package com.campus.mental.chat;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.consultation.ConsultationRepository;
import com.campus.mental.consultation.SharingService;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.campus.mental.consultation.ConsultationRepository.*;

@Service
public class ChatService {
    static final String REPLY_JOB = "AI_CHAT_REPLY";
    static final String SUMMARY_JOB = "AI_CHAT_SUMMARY";
    static final String SESSION_SELECT = """
            SELECT s.id,s.student_id studentId,s.status,s.summary_processing_status summaryProcessingStatus,
                s.error_code errorCode,s.created_at createdAt,s.updated_at updatedAt,s.finished_at finishedAt,
                s.discarded_at discardedAt,s.version,
                (SELECT id FROM ai_summary WHERE session_id=s.id AND deleted_at IS NULL) summaryId
            FROM ai_session s
            """;
    static final String MESSAGE_SELECT = """
            SELECT id,session_id sessionId,sender,client_message_id clientMessageId,text,input_modality inputModality,
                status,error_code errorCode,reply_to_message_id replyToMessageId,agent_cards agentCards,sequence_no `sequence`,created_at createdAt
            """;
    private final ConsultationRepository repo;
    private final SharingService summaries;

    public ChatService(ConsultationRepository repo, SharingService summaries) {
        this.repo = repo;
        this.summaries = summaries;
    }

    @Transactional
    public Map<String, Object> start(AuthPrincipal actor) {
        repo.one("SELECT id FROM student WHERE id=? FOR UPDATE", actor.studentId());
        var existing = active(actor);
        if (existing != null) {
            return existing;
        }
        String session = id();
        repo.update("""
                INSERT INTO ai_session(id,student_id,active_student_id,status,created_at,updated_at)
                VALUES(?,?,?,'ACTIVE',?,?)
                """, session, actor.studentId(), actor.studentId(), now(), now());
        return session(actor, session);
    }

    public Map<String, Object> active(AuthPrincipal actor) {
        return repo.optional(SESSION_SELECT + " WHERE s.active_student_id=?", actor.studentId()).orElse(null);
    }

    public Map<String, Object> session(AuthPrincipal actor, String id) {
        return repo.one(SESSION_SELECT + " WHERE s.id=? AND s.student_id=?", id, actor.studentId());
    }

    private Map<String, Object> lock(AuthPrincipal actor, String id) {
        return repo.one("SELECT id,status,version,summary_processing_status summaryProcessingStatus"
                + " FROM ai_session WHERE id=? AND student_id=? FOR UPDATE", id, actor.studentId());
    }

    private void readable(Map<String, Object> session) {
        if ("DISCARDED".equals(session.get("status"))) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
    }

    public PageResult<Map<String, Object>> messages(AuthPrincipal actor, String id, PageQuery page) {
        readable(session(actor, id));
        var result = repo.page(MESSAGE_SELECT, "FROM ai_message", new Filter().add("session_id=?", id),
                "sequence_no DESC", page);
        List<Map<String, Object>> ordered = new ArrayList<>(result.items().stream().map(this::messageView).toList());
        Collections.reverse(ordered);
        return new PageResult<>(ordered, result.page(), result.pageSize(), result.total());
    }

    private Map<String, Object> messageView(Map<String, Object> row) {
        if (row.get("agentCards") == null) row.remove("agentCards");
        if ("STUDENT".equals(row.get("sender"))) {
            row.put("emotionStatus", "NOT_ANALYZED");
        }
        return row;
    }

    private Map<String, Object> studentMessage(String session, String message) {
        return messageView(repo.one(MESSAGE_SELECT + " FROM ai_message WHERE id=? AND session_id=? AND sender='STUDENT'",
                message, session));
    }

    public Map<String, Object> result(AuthPrincipal actor, String session, String message) {
        readable(session(actor, session));
        var student = studentMessage(session, message);
        var reply = repo.optional(MESSAGE_SELECT + " FROM ai_message WHERE session_id=? AND reply_to_message_id=?",
                session, message).map(this::messageView).orElse(null);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", message);
        result.put("status", student.get("status"));
        result.put("studentMessage", student);
        result.put("assistantMessage", reply);
        result.put("errorCode", student.get("errorCode"));
        result.put("retryable", "FAILED".equals(student.get("status")));
        return result;
    }

    @Transactional
    public Map<String, Object> send(AuthPrincipal actor, String id, ChatRequests.SendMessage input) {
        var session = lock(actor, id);
        readable(session);
        if (!"TEXT".equals(input.modality()) || input.voiceMediaId() != null) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "当前会话支持文本输入", null);
        }
        String text = input.text() == null ? "" : input.text().strip();
        if (text.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "请输入对话内容", null);
        }
        var existing = repo.optional("SELECT id,text FROM ai_message WHERE session_id=? AND client_message_id=?",
                id, input.clientMessageId());
        if (existing.isPresent()) {
            if (!text.equals(existing.get().get("text"))) {
                throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
            }
            return result(actor, id, (String) existing.get().get("id"));
        }
        require("ACTIVE".equals(session.get("status")), "请开启新的对话");
        require(repo.count("""
                SELECT COUNT(*) FROM ai_message WHERE session_id=? AND sender='STUDENT'
                  AND status IN ('PROCESSING','FAILED')
                """, id) == 0, "请等待当前回复，失败时可重试或结束对话");
        require(repo.count("SELECT COUNT(*) FROM ai_message WHERE session_id=?", id) < 100
                && repo.count("SELECT COALESCE(SUM(CHAR_LENGTH(text)),0) FROM ai_message WHERE session_id=?", id) < 24000,
                "本次对话较长，请先结束并保存小结");

        String messageId = id();
        long nextSequence = repo.count("SELECT COALESCE(MAX(sequence_no),0) FROM ai_message WHERE session_id=?", id) + 1;
        repo.update("""
                INSERT INTO ai_message(id,session_id,sender,client_message_id,text,input_modality,status,sequence_no,created_at,updated_at)
                VALUES(?,?,'STUDENT',?,?,'TEXT','PROCESSING',?,?,?)
                """, messageId, id, input.clientMessageId(), text, nextSequence, now(), now());
        enqueue(REPLY_JOB, "AI_MESSAGE", messageId, id);
        touch(id);
        return result(actor, id, messageId);
    }

    @Transactional
    public Map<String, Object> retry(AuthPrincipal actor, String session, String message) {
        var row = lock(actor, session);
        require("ACTIVE".equals(row.get("status")), "当前会话已结束");
        var student = studentMessage(session, message);
        if (!"FAILED".equals(student.get("status"))) {
            return result(actor, session, message);
        }
        repo.update("UPDATE ai_message SET status='PROCESSING',error_code=NULL,updated_at=? WHERE id=?", now(), message);
        requeue(REPLY_JOB, message);
        touch(session);
        return result(actor, session, message);
    }

    @Transactional
    public Map<String, Object> finish(AuthPrincipal actor, String id, ChatRequests.Version input) {
        var row = lock(actor, id);
        String status = (String) row.get("status");
        if ("FINISHED".equals(status)) {
            return finishResult(actor, id);
        }
        version(row, input.version());
        if ("FINISHING".equals(status)) {
            if ("FAILED".equals(row.get("summaryProcessingStatus"))) {
                repo.update("UPDATE ai_session SET summary_processing_status='PROCESSING',error_code=NULL,updated_at=?,version=version+1 WHERE id=?",
                        now(), id);
                requeue(SUMMARY_JOB, id);
            }
            return finishResult(actor, id);
        }
        require("ACTIVE".equals(status), "当前会话无法结束");
        require(repo.count("SELECT COUNT(*) FROM ai_message WHERE session_id=? AND sender='STUDENT'", id) > 0,
                "请先发送一条消息");
        require(repo.count("SELECT COUNT(*) FROM ai_message WHERE session_id=? AND status='PROCESSING'", id) == 0,
                "请等待当前回复完成");
        repo.update("""
                UPDATE ai_session SET status='FINISHING',summary_processing_status='PROCESSING',
                    error_code=NULL,updated_at=?,version=version+1 WHERE id=?
                """, now(), id);
        enqueue(SUMMARY_JOB, "AI_SESSION", id, id);
        return finishResult(actor, id);
    }

    private Map<String, Object> finishResult(AuthPrincipal actor, String id) {
        var session = session(actor, id);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("session", session);
        result.put("status", session.get("summaryProcessingStatus"));
        result.put("summary", session.get("summaryId") == null ? null
                : summaries.summary(actor, (String) session.get("summaryId")));
        result.put("errorCode", session.get("errorCode"));
        return result;
    }

    @Transactional
    public Map<String, Object> discard(AuthPrincipal actor, String id, ChatRequests.Version input) {
        var row = lock(actor, id);
        if ("DISCARDED".equals(row.get("status"))) {
            return session(actor, id);
        }
        version(row, input.version());
        require(List.of("ACTIVE", "FINISHING").contains(row.get("status")), "当前会话已保存小结");
        repo.update("""
                UPDATE ai_session SET status='DISCARDED',active_student_id=NULL,discarded_at=?,
                    updated_at=?,version=version+1 WHERE id=?
                """, now(), now(), id);
        repo.update("""
                UPDATE async_task SET status='CANCELLED',lease_owner=NULL,lease_until=NULL,updated_at=?,version=version+1
                WHERE status IN ('PENDING','RUNNING') AND
                    ((task_type=? AND target_id=?) OR (task_type=? AND target_id IN
                        (SELECT id FROM ai_message WHERE session_id=?)))
                """, now(), SUMMARY_JOB, id, REPLY_JOB, id);
        return session(actor, id);
    }

    private void touch(String session) {
        repo.update("UPDATE ai_session SET updated_at=?,version=version+1 WHERE id=?", now(), session);
    }

    private void enqueue(String type, String targetType, String target, String session) {
        repo.update("""
                INSERT INTO async_task(id,task_type,deduplication_key,target_type,target_id,payload,status,next_run_at,created_at,updated_at)
                VALUES(?,?,?,?,?,?,'PENDING',?,?,?)
                """, id(), type, target, targetType, target, repo.encode(Map.of("sessionId", session)), now(), now(), now());
    }

    private void requeue(String type, String target) {
        repo.update("""
                UPDATE async_task SET status='PENDING',attempt=0,next_run_at=?,lease_owner=NULL,lease_until=NULL,
                    last_error_code=NULL,updated_at=?,version=version+1
                WHERE task_type=? AND target_id=? AND status='FAILED'
                """, now(), now(), type, target);
    }
}
