package com.campus.mental.chat;

import com.campus.mental.agent.AgentResult;
import com.campus.mental.consultation.ConsultationRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static com.campus.mental.chat.ChatService.*;
import static com.campus.mental.consultation.ConsultationRepository.*;

@Service
public class ChatJobService {
    private static final String ASSISTANT_PROMPT = """
            你是高校心理辅助系统中的 AI 疏导助手。使用中文、温和而尊重的语言，认真回应学生当前表达，
            结合本次对话中的实际信息进行倾听、开放式提问和可行的日常自助建议。
            自然地保持上下文连贯，避免模板式回复。不要声称自己是医生或心理咨询师，不做临床诊断、
            不给出药物或治疗处方，不猜测未提供的个人信息，不生成情绪识别标签或评分。
            如果学生提到可能伤害自己或他人、正在遭受伤害或其他紧迫危险，优先鼓励联系现场可信赖的人、
            校园心理中心、当地紧急救援或医疗服务，并关切其当前安全。不要编造电话号码，
            不得声称已代为派发工单或通知老师。鼓励学生在有需要时使用线下咨询预约。
            回复控制在适合手机聊天阅读的篇幅；避免要求提供姓名、学号、电话等个人标识。
            """;
    private static final String SUMMARY_PROMPT = """
            你负责整理高校心理辅助系统中学生本次 AI 对话的小结。
            依据输入对话总结学生主动表达的问题、讨论过的应对方式和学生下一步可以考虑的行动。
            区分学生实际表达和助手建议，不添加对话中未出现的事实、临床诊断、情绪分类或置信度。
            使用中文。仅输出 JSON 对象，字段 title 为不超过 40 字的简短标题，text 为 150 至 500 字的摘要。
            避免包含姓名、学号、电话等个人标识信息。小结供学生本人查看或由学生主动授权给咨询教师。
            """;

    private final ConsultationRepository repo;
    private final ObjectMapper json;
    private final long leaseSeconds;

    public ChatJobService(ConsultationRepository repo, ObjectMapper json,
                          @Value("${campus.chat.timeout-seconds:90}") long timeoutSeconds) {
        this.repo = repo;
        this.json = json;
        this.leaseSeconds = Math.max(180, timeoutSeconds + 60);
    }

    public record Job(String id, String type, String targetId, String sessionId, String lease, boolean exhausted) {
        boolean isReply() {
            return REPLY_JOB.equals(type);
        }
    }

    public record Summary(String title, String text) {}

    @Transactional
    public Job claim() {
        var task = repo.optional("""
                SELECT id,task_type taskType,target_id targetId,attempt,max_attempts maxAttempts,
                    CASE WHEN task_type='AI_CHAT_REPLY' THEN
                        (SELECT session_id FROM ai_message WHERE id=async_task.target_id)
                        ELSE target_id END sessionId
                FROM async_task
                WHERE task_type IN ('AI_CHAT_REPLY','AI_CHAT_SUMMARY')
                    AND ((status='PENDING' AND next_run_at<=?) OR (status='RUNNING' AND lease_until<=?))
                ORDER BY next_run_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
                """, now(), now());
        if (task.isEmpty()) {
            return null;
        }

        Map<String, Object> row = task.get();
        String lease = id();
        String taskId = (String) row.get("id");
        boolean exhausted = ((Number) row.get("attempt")).intValue() >= ((Number) row.get("maxAttempts")).intValue();
        repo.update("""
                UPDATE async_task SET status='RUNNING',lease_owner=?,lease_until=?,
                    attempt=CASE WHEN attempt<max_attempts THEN attempt+1 ELSE attempt END,
                    updated_at=?,version=version+1 WHERE id=?
                """, lease, ts(Instant.now().plusSeconds(leaseSeconds)), now(), taskId);
        return new Job(taskId, (String) row.get("taskType"), (String) row.get("targetId"),
                (String) row.get("sessionId"), lease, exhausted);
    }

    public List<Map<String, String>> prompt(Job job) {
        var session = repo.optional("SELECT status FROM ai_session WHERE id=?", job.sessionId());
        if (session.isEmpty() || !(job.isReply() ? "ACTIVE" : "FINISHING").equals(session.get().get("status"))) {
            return List.of();
        }
        List<Map<String, Object>> history = repo.list("""
                SELECT sender,text FROM ai_message WHERE session_id=? ORDER BY sequence_no
                """, job.sessionId());
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", job.isReply() ? ASSISTANT_PROMPT : SUMMARY_PROMPT));
        if (job.isReply()) {
            for (var row : history) {
                String role = "STUDENT".equals(row.get("sender")) ? "user" : "assistant";
                messages.add(Map.of("role", role, "content", (String) row.get("text")));
            }
        } else {
            StringBuilder transcript = new StringBuilder("请整理以下本次对话记录：\n");
            for (var row : history) {
                transcript.append("STUDENT".equals(row.get("sender")) ? "学生：" : "助手：")
                        .append(row.get("text")).append("\n");
            }
            messages.add(Map.of("role", "user", "content", transcript.toString()));
        }
        return messages;
    }

    public Summary parseSummary(String answer) {
        String cleaned = answer.strip();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```(?:json)?\\s*", "").replaceFirst("\\s*```$", "");
        }
        try {
            var parsed = json.readTree(cleaned);
            String title = parsed.path("title").asText("").strip();
            String text = parsed.path("text").asText("").strip();
            if (!title.isBlank() && !text.isBlank() && text.length() <= 8000) {
                return new Summary(title.length() > 200 ? title.substring(0, 200) : title, text);
            }
        } catch (Exception ignored) {
            // A malformed model response is retried through the same durable task.
        }
        throw new ChatModelClient.ModelFailure("MODEL_INVALID_SUMMARY");
    }

    private boolean ownsLease(Job job) {
        return repo.optional("""
                SELECT id FROM async_task WHERE id=? AND status='RUNNING' AND lease_owner=? FOR UPDATE
                """, job.id(), job.lease()).isPresent();
    }

    private Map<String, Object> lockSession(Job job) {
        if (job.sessionId() == null) {
            return null;
        }
        return repo.optional("SELECT id,student_id studentId,status FROM ai_session WHERE id=? FOR UPDATE",
                job.sessionId()).orElse(null);
    }

    private void finishTask(Job job, String state, String error) {
        repo.update("""
                UPDATE async_task SET status=?,last_error_code=?,lease_owner=NULL,lease_until=NULL,
                    updated_at=?,version=version+1 WHERE id=? AND lease_owner=?
                """, state, error, now(), job.id(), job.lease());
    }

    @Transactional
    public void completeReply(Job job, String answer) {
        completeReply(job, answer, List.of());
    }

    @Transactional
    public void completeReply(Job job, String answer, List<AgentResult.Card> cards) {
        var session = lockSession(job);
        if (!ownsLease(job)) {
            return;
        }
        if (session == null || !"ACTIVE".equals(session.get("status"))) {
            finishTask(job, "CANCELLED", null);
            return;
        }
        var message = repo.one("SELECT status,sequence_no sequenceNo FROM ai_message WHERE id=? AND session_id=?",
                job.targetId(), job.sessionId());
        if (!"PROCESSING".equals(message.get("status"))) {
            finishTask(job, "CANCELLED", null);
            return;
        }
        long sequence = ((Number) message.get("sequenceNo")).longValue() + 1;
        repo.update("""
                INSERT INTO ai_message(id,session_id,sender,text,status,reply_to_message_id,sequence_no,created_at,updated_at,agent_cards)
                VALUES(?,?,'ASSISTANT',?,'COMPLETED',?,?,?,?,?)
                """, id(), job.sessionId(), answer, job.targetId(), sequence, now(), now(), cards.isEmpty() ? null : repo.encode(cards));
        repo.update("UPDATE ai_message SET status='COMPLETED',error_code=NULL,updated_at=? WHERE id=?",
                now(), job.targetId());
        repo.update("UPDATE ai_session SET updated_at=?,version=version+1 WHERE id=?", now(), job.sessionId());
        finishTask(job, "SUCCEEDED", null);
    }

    @Transactional
    public void completeSummary(Job job, Summary summary, String modelName) {
        var session = lockSession(job);
        if (!ownsLease(job)) {
            return;
        }
        if (session == null || !"FINISHING".equals(session.get("status"))) {
            finishTask(job, "CANCELLED", null);
            return;
        }
        long studentMessages = repo.count("SELECT COUNT(*) FROM ai_message WHERE session_id=? AND sender='STUDENT'",
                job.sessionId());
        repo.update("""
                INSERT INTO ai_summary(id,student_id,session_id,title,text,emotion_labels,message_count,created_at,model_name)
                VALUES(?,?,?,?,?,'[]',?,?,?)
                """, id(), session.get("studentId"), job.sessionId(), summary.title(), summary.text(),
                studentMessages, now(), modelName);
        repo.update("""
                UPDATE ai_session SET status='FINISHED',summary_processing_status='COMPLETED',error_code=NULL,
                    active_student_id=NULL,finished_at=?,updated_at=?,version=version+1 WHERE id=?
                """, now(), now(), job.sessionId());
        finishTask(job, "SUCCEEDED", null);
    }

    @Transactional
    public void fail(Job job, String error) {
        var session = lockSession(job);
        if (!ownsLease(job)) {
            return;
        }
        if (session == null || !(job.isReply() ? "ACTIVE" : "FINISHING").equals(session.get("status"))) {
            finishTask(job, "CANCELLED", null);
            return;
        }
        if (job.isReply()) {
            repo.update("UPDATE ai_message SET status='FAILED',error_code=?,updated_at=? WHERE id=? AND status='PROCESSING'",
                    error, now(), job.targetId());
        } else {
            repo.update("UPDATE ai_session SET summary_processing_status='FAILED',error_code=? WHERE id=?",
                    error, job.sessionId());
        }
        repo.update("UPDATE ai_session SET updated_at=?,version=version+1 WHERE id=?", now(), job.sessionId());
        finishTask(job, "FAILED", error);
    }

    @Transactional
    public void cancel(Job job) {
        if (ownsLease(job)) {
            finishTask(job, "CANCELLED", null);
        }
    }
}
