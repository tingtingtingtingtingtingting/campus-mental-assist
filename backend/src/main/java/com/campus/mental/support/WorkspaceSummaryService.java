package com.campus.mental.support;

import com.campus.mental.common.exception.*;
import com.campus.mental.common.time.BusinessTime;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static com.campus.mental.support.SupportRepository.*;

@Service
public class WorkspaceSummaryService {
    private final SupportRepository repo;
    private final NotificationService notifications;
    private final EmergencySettingsService settings;
    public WorkspaceSummaryService(SupportRepository repo,NotificationService notifications,EmergencySettingsService settings){
        this.repo=repo;this.notifications=notifications;this.settings=settings;
    }
    @Transactional(readOnly=true)
    public Map<String,Object> dashboard(AuthPrincipal actor,LocalDate from,LocalDate to){
        if(from==null||to==null||from.isAfter(to)||to.isAfter(from.plusDays(366)))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        String teacher=actor.teacherId();
        var start=ts(BusinessTime.startOfDay(from));var end=ts(BusinessTime.endExclusive(to));
        boolean receiver=settings.isReceiver(teacher);
        Map<String,Object> counts=new LinkedHashMap<>();
        counts.put("pendingBookings",repo.count("SELECT COUNT(*) FROM booking WHERE teacher_id=? AND status='PENDING'",teacher));
        counts.put("pendingReschedules",repo.count("SELECT COUNT(*) FROM booking WHERE teacher_id=? AND status='RESCHEDULE_PROPOSED'",teacher));
        counts.put("waitingEmergency",receiver?repo.count("SELECT COUNT(*) FROM emergency_request WHERE status='WAITING_ACK'"):0);
        counts.put("ownEmergency",repo.count("SELECT COUNT(*) FROM emergency_request WHERE handler_teacher_id=? AND status IN ('IN_PROGRESS','TRANSFERRED')",teacher));
        counts.put("dueFollowups",repo.count("SELECT COUNT(*) FROM follow_up WHERE teacher_id=? AND status='PENDING' AND scheduled_at>=? AND scheduled_at<?",teacher,start,end));
        counts.put("unreadNotifications",notifications.unread(actor.accountId()));
        List<Map<String,Object>> items=new ArrayList<>();
        items.addAll(repo.list("""
                SELECT 'BOOKING' targetType,id targetId,'待确认预约' title,status,created_at createdAt,start_at dueAt FROM booking
                WHERE teacher_id=? AND status IN ('PENDING','RESCHEDULE_PROPOSED') ORDER BY created_at DESC LIMIT 20
                """,teacher));
        items.addAll(repo.list("""
                SELECT 'EMERGENCY' targetType,id targetId,'主动求助' title,status,created_at createdAt FROM emergency_request
                WHERE (handler_teacher_id=? AND status IN ('IN_PROGRESS','TRANSFERRED')) OR (?=TRUE AND status='WAITING_ACK')
                ORDER BY created_at DESC LIMIT 20
                """,teacher,receiver));
        items.addAll(repo.list("""
                SELECT 'FOLLOW_UP' targetType,id targetId,'随访任务' title,status,scheduled_at dueAt,created_at createdAt FROM follow_up
                WHERE teacher_id=? AND status='PENDING' AND scheduled_at>=? AND scheduled_at<? ORDER BY scheduled_at LIMIT 20
                """,teacher,start,end));
        List<Map<String,Object>> calendar=new ArrayList<>();
        calendar.addAll(repo.list("""
                SELECT 'SLOT' targetType,id targetId,'线下咨询时段' title,start_at startAt,end_at endAt,location,status
                FROM availability_slot WHERE teacher_id=? AND start_at>=? AND start_at<? ORDER BY start_at
                """,teacher,start,end));
        calendar.addAll(repo.list("""
                SELECT 'FOLLOW_UP' targetType,id targetId,'随访任务' title,scheduled_at startAt,status FROM follow_up
                WHERE teacher_id=? AND scheduled_at>=? AND scheduled_at<? ORDER BY scheduled_at
                """,teacher,start,end));
        calendar.sort(Comparator.comparing(item->(Instant)item.get("startAt")));
        long all=repo.count("SELECT COUNT(*) FROM student s JOIN account a ON a.id=s.account_id WHERE a.status='ACTIVE'");
        long recorded=repo.count("""
                SELECT COUNT(DISTINCT e.student_id) FROM emotion_record e JOIN student s ON s.id=e.student_id JOIN account a ON a.id=s.account_id
                WHERE a.status='ACTIVE' AND e.visibility='STUDENT_AND_TEACHER' AND e.recorded_at>=? AND e.recorded_at<?
                """,start,end);
        return Map.of("from",from,"to",to,"counts",counts,"todos",items,"workItems",items,"calendar",calendar,
                "emotionCoverage",Map.of("from",from,"to",to,"withRecords",recorded,"withoutRecords",all-recorded));
    }
    public record EmotionOverview(long students, long records, List<String> labels) {}

    public EmotionOverview emotions(LocalDate from, LocalDate to) {
        var start = ts(BusinessTime.startOfDay(from));
        var end = ts(BusinessTime.endExclusive(to));
        String visible = """
                FROM emotion_record e JOIN student s ON s.id=e.student_id JOIN account a ON a.id=s.account_id
                WHERE a.status='ACTIVE' AND e.visibility='STUDENT_AND_TEACHER'
                  AND e.recorded_at>=? AND e.recorded_at<?
                """;
        var counts = repo.one("SELECT COUNT(DISTINCT e.student_id) students, COUNT(*) records " + visible, start, end);
        var labels = repo.list("SELECT e.label, COUNT(*) amount " + visible
                + " AND e.label IS NOT NULL AND e.label<>'' GROUP BY e.label ORDER BY amount DESC,e.label LIMIT 4",
                start, end).stream().map(row -> row.get("label") + " " + row.get("amount") + " 条").toList();
        return new EmotionOverview(((Number) counts.get("students")).longValue(),
                ((Number) counts.get("records")).longValue(), labels);
    }

    public Map<String,Object> management(){
        return Map.of(
                "studentCounts",accounts("STUDENT"),"teacherCounts",accounts("TEACHER"),
                "feedbackCounts",Map.of("total",repo.count("SELECT COUNT(*) FROM feedback"),"pending",repo.count("SELECT COUNT(*) FROM feedback WHERE status='PENDING'"),"processing",repo.count("SELECT COUNT(*) FROM feedback WHERE status='PROCESSING'"),"resolved",repo.count("SELECT COUNT(*) FROM feedback WHERE status='RESOLVED'")),
                "treeCounts",Map.of("total",repo.count("SELECT COUNT(*) FROM tree_post"),"visible",repo.count("SELECT COUNT(*) FROM tree_post WHERE status='VISIBLE'"),"hidden",repo.count("SELECT COUNT(*) FROM tree_post WHERE status='HIDDEN'"),"pendingReports",repo.count("SELECT COUNT(*) FROM content_report WHERE target_type IN ('TREE_POST','TREE_REPLY') AND status='PENDING'")),
                "scaleCounts",Map.of("total",repo.count("SELECT COUNT(*) FROM scale"),"draft",repo.count("SELECT COUNT(*) FROM scale WHERE status='DRAFT'"),"published",repo.count("SELECT COUNT(*) FROM scale WHERE status='PUBLISHED'"),"offline",repo.count("SELECT COUNT(*) FROM scale WHERE status='OFFLINE'")));
    }
    private Map<String,Object> accounts(String role){
        return Map.of("total",repo.count("SELECT COUNT(*) FROM account WHERE role=?",role),"active",repo.count("SELECT COUNT(*) FROM account WHERE role=? AND status='ACTIVE'",role),
                "disabled",repo.count("SELECT COUNT(*) FROM account WHERE role=? AND status='DISABLED'",role));
    }
}
