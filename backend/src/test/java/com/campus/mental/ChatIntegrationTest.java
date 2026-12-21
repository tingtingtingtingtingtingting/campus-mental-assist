package com.campus.mental;

import com.campus.mental.chat.ChatJobService;
import com.campus.mental.chat.ChatRequests;
import com.campus.mental.chat.ChatService;
import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.consultation.SharingService;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.repository.PeopleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = {"campus.chat.task-check-ms=600000", "campus.chat.api-key="})
@ActiveProfiles("test")
class ChatIntegrationTest {
    @Autowired ChatService chat;
    @Autowired ChatJobService jobs;
    @Autowired SharingService summaries;
    @Autowired PeopleRepository people;
    @Autowired PasswordEncoder passwords;
    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () ->
                "jdbc:h2:mem:campus_chat;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
    }

    @Test
    void durableConversationRetrySummaryAndIsolation() {
        AuthPrincipal student = student();
        AuthPrincipal other = student();
        var session = chat.start(student);
        String sessionId = (String) session.get("id");
        assertThat(chat.start(student).get("id")).isEqualTo(sessionId);
        assertThatThrownBy(() -> chat.session(other, sessionId)).isInstanceOf(BusinessException.class);

        var input = new ChatRequests.SendMessage("client-a", "TEXT", "测试：最近课程较多。", null);
        var result = chat.send(student, sessionId, input);
        String messageId = (String) result.get("id");
        assertThat(result.get("status")).isEqualTo("PROCESSING");
        assertThat(chat.send(student, sessionId, input).get("id")).isEqualTo(messageId);
        assertThatThrownBy(() -> chat.send(student, sessionId,
                new ChatRequests.SendMessage("client-a", "TEXT", "不同内容", null)))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> chat.finish(student, sessionId, version(chat.session(student, sessionId))))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> chat.result(other, sessionId, messageId)).isInstanceOf(BusinessException.class);

        var job = jobs.claim();
        assertThat(job.targetId()).isEqualTo(messageId);
        assertThat(jobs.prompt(job)).anyMatch(row -> row.get("content").equals(input.text()));
        jobs.fail(job, "MODEL_RATE_LIMITED");
        assertThat(chat.result(student, sessionId, messageId).get("status")).isEqualTo("FAILED");
        assertThat(chat.retry(student, sessionId, messageId).get("id")).isEqualTo(messageId);
        var retry = jobs.claim();
        assertThat(retry.id()).isEqualTo(job.id());
        jobs.completeReply(retry, "测试回复：可以先梳理课程任务。");
        assertThat(chat.result(student, sessionId, messageId).get("status")).isEqualTo("COMPLETED");
        assertThat(chat.messages(student, sessionId, new PageQuery()).items()).hasSize(2);
        assertThat(chat.messages(student, sessionId, new PageQuery()).items().getFirst().get("emotionStatus"))
                .isEqualTo("NOT_ANALYZED");

        var second = chat.send(student, sessionId,
                new ChatRequests.SendMessage("client-b", "TEXT", "我准备列一个清单。", null));
        var secondJob = jobs.claim();
        assertThat(jobs.prompt(secondJob)).hasSize(4);
        jobs.completeReply(secondJob, "测试回复：可以从最紧急的一项开始。");
        assertThat(chat.result(student, sessionId, (String) second.get("id")).get("status")).isEqualTo("COMPLETED");

        var ending = chat.finish(student, sessionId, version(chat.session(student, sessionId)));
        assertThat(ending.get("status")).isEqualTo("PROCESSING");
        var summaryJob = jobs.claim();
        var parsed = jobs.parseSummary("{\"title\":\"课程安排\",\"text\":\"学生表达课程较多，讨论了梳理任务和列清单。\"}");
        jobs.completeSummary(summaryJob, parsed, "test-model");
        var finished = chat.session(student, sessionId);
        assertThat(finished.get("status")).isEqualTo("FINISHED");
        assertThat(chat.active(student)).isNull();
        String summaryId = (String) finished.get("summaryId");
        assertThat(summaries.summary(student, summaryId).get("title")).isEqualTo("课程安排");
        assertThat(summaries.summaries(student, new PageQuery()).total()).isEqualTo(1);
        assertThatThrownBy(() -> summaries.summary(other, summaryId)).isInstanceOf(BusinessException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM emotion_record WHERE student_id=?", Long.class, student.studentId()))
                .isZero();

        var next = chat.start(student);
        String nextId = (String) next.get("id");
        chat.send(student, nextId, new ChatRequests.SendMessage("discard", "TEXT", "要清空的测试对话", null));
        var discardedJob = jobs.claim();
        chat.discard(student, nextId, version(chat.session(student, nextId)));
        jobs.completeReply(discardedJob, "不得写入的回复");
        assertThat(chat.active(student)).isNull();
        assertThatThrownBy(() -> chat.messages(student, nextId, new PageQuery())).isInstanceOf(BusinessException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ai_message WHERE session_id=? AND sender='ASSISTANT'",
                Long.class, nextId)).isZero();
    }

    private ChatRequests.Version version(Map<String, Object> row) {
        return new ChatRequests.Version(((Number) row.get("version")).longValue());
    }

    private AuthPrincipal student() {
        String account = "test_chat_" + UUID.randomUUID().toString().substring(0, 8);
        String student = account + "_id";
        String password = "CampusTest123";
        people.insertAccount(account, account, passwords.encode(password), Role.STUDENT);
        people.insertStudent(student, account, new StudentCreate(account, password, "测试学生",
                account + "_no", "测试学院", "2024级", null));
        return new AuthPrincipal(account, Role.STUDENT, student, null, "test-session");
    }
}
