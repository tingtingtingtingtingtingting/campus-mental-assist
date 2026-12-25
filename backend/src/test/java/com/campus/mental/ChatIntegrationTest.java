package com.campus.mental;

import com.campus.mental.agent.CampusAgent;
import com.campus.mental.agent.WorkspaceConversationService;
import com.campus.mental.agent.AgentController;
import com.campus.mental.support.NotificationService;
import com.campus.mental.chat.ChatJobService;
import com.campus.mental.chat.ChatModelClient;
import com.campus.mental.chat.ChatRequests;
import com.campus.mental.chat.ChatService;
import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.time.BusinessTime;
import com.campus.mental.consultation.ConsultationDates;
import com.campus.mental.consultation.ConsultationRequests.SlotInput;
import com.campus.mental.consultation.ScheduleService;
import com.campus.mental.consultation.SharingService;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.dto.PeopleRequests.TeacherCreate;
import com.campus.mental.user.repository.PeopleRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@SpringBootTest(properties = {"campus.chat.task-check-ms=600000", "campus.chat.api-key="})
@ActiveProfiles("test")
class ChatIntegrationTest {
    @Autowired ChatService chat;
    @Autowired NotificationService notifications;
    @Autowired CampusAgent agent;
    @Autowired WorkspaceConversationService conversations;
    @Autowired ScheduleService schedule;
    @MockitoBean ChatModelClient model;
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
        assertThatThrownBy(() -> summaries.deleteSummary(other, summaryId)).isInstanceOf(BusinessException.class);
        summaries.deleteSummary(student, summaryId);
        assertThat(summaries.summaries(student, new PageQuery()).total()).isZero();
        assertThatThrownBy(() -> summaries.summary(student, summaryId)).isInstanceOf(BusinessException.class);
        assertThat(chat.session(student, sessionId).get("summaryId")).isNull();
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

    @Test
    void agentUsesLiveSlotsAndPersistsCardsForTheOwner() {
        var first = teacher("林晓");
        var second = teacher("林舟");
        var date = ConsultationDates.today().plusDays(2);
        Instant afternoon = BusinessTime.startOfDay(date).plusSeconds(14 * 3600);
        var open = schedule.create(first, new SlotInput(afternoon, afternoon.plusSeconds(3600), "咨询室 A", null));
        schedule.create(first, new SlotInput(afternoon.minusSeconds(18000), afternoon.minusSeconds(14400), "咨询室 A", null));
        var held = schedule.create(second, new SlotInput(afternoon, afternoon.plusSeconds(3600), "咨询室 B", null));
        jdbc.update("UPDATE availability_slot SET status='BOOKED' WHERE id=?", held.get("id"));

        var owner = student();
        String sessionId = (String) chat.start(owner).get("id");
        chat.send(owner, sessionId, new ChatRequests.SendMessage("slots", "TEXT", "后天下午谁可以预约？", null));
        var job = jobs.claim();
        when(model.complete(anyList(), anyInt())).thenReturn(
                "{\"tool\":\"SLOTS\",\"from\":\"" + date + "\",\"period\":\"PM\"}");
        var prompt = jobs.prompt(job);
        var result = agent.studentReply(prompt);
        assertThat(result.cards()).hasSize(1);
        var card = result.cards().getFirst();
        assertThat(card.id()).isEqualTo(open.get("id"));
        assertThat(card.title()).isEqualTo("林晓");
        assertThat(card.detail()).contains("14:00–15:00", "咨询室 A");
        assertThat(schedule.publicSlots(first.teacherId(), date, date)).hasSize(2);
        jobs.completeReply(job, result.message(), result.cards());
        var reply = chat.messages(owner, sessionId, new PageQuery()).items().getLast();
        assertThat(((JsonNode) reply.get("agentCards")).get(0).path("id").asText()).isEqualTo(card.id());
        assertThatThrownBy(() -> chat.messages(student(), sessionId, new PageQuery()))
                .isInstanceOf(BusinessException.class);

        assertThat(agent.workspaceReply(second, "我的可约时段").cards()).isEmpty();
        assertThat(agent.workspaceReply(first, "我的可约时段").cards()).containsExactly(card);
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"SLOTS\",\"keyword\":\"林\"}");
        assertThat(agent.studentReply(prompt).message()).contains("林晓", "林舟");
    }

    @Test
    void agentRejectsCrossRoleToolsAndUsesManagementCounts() {
        var teacher = teacher("周老师");
        var admin = new AuthPrincipal("admin", Role.ADMIN, null, null, "test-session");
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"FEEDBACK\"}");
        assertThat(agent.workspaceReply(teacher, "反馈").section()).isNull();
        assertThat(agent.workspaceReply(admin, "反馈").section()).isEqualTo("feedback");
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"BOOKINGS\"}");
        assertThat(agent.workspaceReply(admin, "预约").section()).isNull();
        assertThat(agent.workspaceReply(teacher, "待确认").section()).isEqualTo("bookings");
    }

    @Test
    void resourceSearchUsesCategoryAndExcludesUnpublishedArticles() {
        var author = teacher("陈老师");
        for (String status : List.of("DRAFT", "PUBLISHED")) {
            jdbc.update("""
                    INSERT INTO article(id,author_id,title,category,tags,summary,content,status,created_at,updated_at)
                    VALUES(?,?,'校园生活','学习压力','[]','休息建议','正文',?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
                    """, status, author.teacherId(), status);
        }
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"ARTICLES\",\"keyword\":\"缓解压力\"}");
        var result = agent.studentReply(List.of(Map.of("role", "user", "content", "推荐缓解压力的文章")));
        assertThat(result.cards()).hasSize(1);
        assertThat(result.cards().getFirst().id()).isEqualTo("PUBLISHED");
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"ARTICLES\"}");
        var withoutKeyword = agent.studentReply(List.of(Map.of("role", "user", "content", "推荐缓解压力的文章")));
        assertThat(withoutKeyword.message()).contains("压力");
        assertThat(withoutKeyword.cards()).isEqualTo(result.cards());
    }

    @Test
    void deletedNoticeIsHiddenOnlyForItsRecipient() {
        var owner = student();
        var other = student();
        notifications.publish(owner.accountId(), "BOOKING", "预约提醒", "已确认", "BOOKING", "b1", "event-1");
        String id = (String) notifications.list(owner, new PageQuery(), null, null).items().getFirst().get("id");
        assertThatThrownBy(() -> notifications.delete(other, id)).isInstanceOf(BusinessException.class);
        assertThat(notifications.unread(owner.accountId())).isEqualTo(1);
        notifications.delete(owner, id);
        assertThat(notifications.unread(owner.accountId())).isZero();
        assertThat(notifications.list(owner, new PageQuery(), null, null).total()).isZero();
        assertThatThrownBy(() -> notifications.read(owner, id)).isInstanceOf(BusinessException.class);
        assertThat(notifications.readAll(owner, null)).isZero();
    }

    @Test
    void profilesGroundModelAndWebChatKeepsContext() {
        var teacher = teacher("唐晓");
        jdbc.update("UPDATE teacher SET introduction='专注校园适应',contact_phone='12345678901' WHERE id=?",
                teacher.teacherId());
        when(model.complete(anyList(), anyInt())).thenAnswer(call -> {
            List<Map<String, String>> messages = call.getArgument(0);
            assertThat(messages.getFirst().get("content")).contains("唐晓", "专注校园适应").doesNotContain("12345678901");
            return "唐晓老师专注校园适应。";
        });
        var result = agent.studentReply(List.of(Map.of("role", "user", "content", "可以介绍这几个心理咨询老师吗")));
        assertThat(result.message()).contains("唐晓");
        assertThat(result.cards()).anyMatch(card -> card.kind().equals("TEACHER") && card.id().equals(teacher.teacherId()));

        org.mockito.Mockito.reset(model);
        when(model.complete(anyList(), anyInt())).thenAnswer(call -> {
            List<Map<String, String>> messages = call.getArgument(0);
            assertThat(messages).extracting(row -> row.get("content")).contains("今天星期几", "今天是星期五", "那明天呢");
            return "{\"tool\":\"CHAT\",\"reply\":\"明天是星期六。\"}";
        });
        var history = List.of(new AgentController.Turn("今天星期几", "今天是星期五"));
        assertThat(agent.workspaceReply(teacher, "那明天呢", history).message()).contains("星期六");
    }

    @Test
    void unknownIntentFallsBackToConversationalAnswer() {
        var teacher = teacher("叶老师");
        when(model.complete(anyList(), anyInt())).thenReturn("无法解析的输出", "我们可以从你关心的情况开始聊。");
        assertThat(agent.workspaceReply(teacher, "想聊聊最近的工作").message()).contains("关心的情况");
    }

    @Test
    void workspaceHistoryIsScopedToTheOwnerAndRestoredForFollowUps() {
        var owner = teacher("徐老师");
        var other = teacher("汤老师");
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"CHAT\",\"reply\":\"今天是星期五。\"}");
        var first = conversations.ask(owner, new AgentController.Question("今天星期几", null, null));
        String id = first.conversationId();
        assertThat(conversations.conversations(owner).getFirst().get("title")).isEqualTo("今天星期几");
        assertThat(conversations.conversations(other)).isEmpty();
        assertThatThrownBy(() -> conversations.turns(other, id)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> conversations.ask(other, new AgentController.Question("继续", null, id)))
                .isInstanceOf(BusinessException.class);
        when(model.complete(anyList(), anyInt())).thenAnswer(call -> {
            List<Map<String, String>> messages = call.getArgument(0);
            assertThat(messages).extracting(row -> row.get("content")).contains("今天星期几", "今天是星期五。", "明天呢");
            return "{\"tool\":\"CHAT\",\"reply\":\"星期六。\"}";
        });
        conversations.ask(owner, new AgentController.Question("明天呢", null, id));
        assertThat(conversations.turns(owner, id)).extracting(WorkspaceConversationService.SavedTurn::question)
                .containsExactly("今天星期几", "明天呢");
    }

    @Test
    void studentEmotionQuestionShowsOnlyVisibleRecordsForTeachers() {
        var owner = student();
        var teacher = teacher("林老师");
        for (String visibility : List.of("STUDENT_AND_TEACHER", "STUDENT_ONLY")) {
            jdbc.update("""
                    INSERT INTO emotion_record(id,student_id,source,source_record_id,recorded_at,label,visibility,summary,created_at,updated_at)
                    VALUES(?,?,'MOOD',?,CURRENT_TIMESTAMP,?,?,'记录',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
                    """, visibility, owner.studentId(), visibility, visibility.equals("STUDENT_ONLY") ? "难过" : "平稳", visibility);
        }
        var result = agent.workspaceReply(teacher, "学生的情绪");
        assertThat(result.section()).isEqualTo("emotions");
        assertThat(result.message()).contains("平稳").doesNotContain("难过");
        var admin = new AuthPrincipal("admin", Role.ADMIN, null, null, "test-session");
        when(model.complete(anyList(), anyInt())).thenReturn("{\"tool\":\"EMOTIONS\"}");
        var advice = agent.workspaceReply(admin, "学生的情绪");
        assertThat(advice.section()).isNull();
        assertThat(advice.message()).contains("支持方法").doesNotContain("平稳");
    }

    private AuthPrincipal teacher(String name) {
        String id = UUID.randomUUID().toString();
        people.insertAccount(id, id, passwords.encode("CampusTest123"), Role.TEACHER);
        people.insertTeacher(id, id, new TeacherCreate(id, "", name, id, "心理教师",
                null, null, List.of(), null, true, false));
        return new AuthPrincipal(id, Role.TEACHER, null, id, "test-session");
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
