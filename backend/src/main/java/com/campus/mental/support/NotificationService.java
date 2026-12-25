package com.campus.mental.support;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
// Domain events are written with their inbox messages in the business transaction.
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.campus.mental.support.SupportRepository.*;
import static com.campus.mental.support.SupportRequests.*;

@Service
public class NotificationService {
    private static final String SELECT="""
            SELECT id,type,title,summary,target_type targetType,target_id targetId,created_at createdAt,read_at readAt
            """;
    private static final String PREF="""
            SELECT booking_enabled bookingEnabled,follow_up_enabled followUpEnabled,feedback_enabled feedbackEnabled,
                tree_reply_enabled treeReplyEnabled,assessment_reminder_enabled assessmentReminderEnabled,mood_reminder_enabled moodReminderEnabled,version
            FROM notification_preference WHERE account_id=?
            """;
    private final SupportRepository repo;

    public NotificationService(SupportRepository repo){this.repo=repo;}

    public String studentAccount(String student){
        return (String)repo.one("SELECT account_id accountId FROM student WHERE id=?",student).get("accountId");
    }
    public String teacherAccount(String teacher){
        return (String)repo.one("SELECT account_id accountId FROM teacher WHERE id=?",teacher).get("accountId");
    }
    public void publish(String account,String type,String title,String summary,String targetType,String targetId,String eventKey){
        if(account==null||repo.count("SELECT COUNT(*) FROM account WHERE id=? AND status='ACTIVE'",account)==0)return;
        if(!enabled(account,type))return;
        String id=id();
        repo.update("""
                INSERT INTO notification(id,recipient_account_id,type,title,summary,target_type,target_id,event_key,created_at)
                VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id
                """,id,account,type,title,summary,targetType,targetId,eventKey,now());
        String actual=(String)repo.one("SELECT id FROM notification WHERE recipient_account_id=? AND event_key=?",account,eventKey).get("id");
        if(id.equals(actual))repo.update("""
                INSERT INTO notification_attempt(id,target_type,target_id,request_id,notification_id,recipient_ref,channel,status,attempted_at)
                VALUES(?,?,?,?,?,?,'IN_APP','SENT',?)
                """,id(),targetType,targetId,"EMERGENCY".equals(targetType)?targetId:null,id,account,now());
    }
    private boolean enabled(String account,String type){
        String field=switch(type){
            case "BOOKING","RESCHEDULE"->"bookingEnabled";
            case "FOLLOW_UP"->"followUpEnabled";
            case "FEEDBACK"->"feedbackEnabled";
            case "TREE_REPLY"->"treeReplyEnabled";
            case "ASSESSMENT_REMINDER"->"assessmentReminderEnabled";
            case "MOOD_REMINDER"->"moodReminderEnabled";
            default->null;
        };
        if(field==null)return true;
        Object flag=preferences(account).get(field);
        return !Boolean.FALSE.equals(flag)&&!Integer.valueOf(0).equals(flag);
    }

    public Map<String,Object> preferences(String account){
        return repo.optional(PREF,account).orElseGet(()->Map.of(
                "bookingEnabled",true,"followUpEnabled",true,"feedbackEnabled",true,"treeReplyEnabled",true,
                "assessmentReminderEnabled",true,"moodReminderEnabled",true,"version",1L));
    }
    @Transactional
    public Map<String,Object> update(AuthPrincipal actor,Preferences input){
        String account=actor.accountId();
        repo.one("SELECT id FROM account WHERE id=? FOR UPDATE",account);
        var old=preferences(account);
        version(old,input.version());
        repo.update("INSERT IGNORE INTO notification_preference(account_id) VALUES(?)",account);
        repo.update("""
                UPDATE notification_preference SET booking_enabled=?,follow_up_enabled=?,feedback_enabled=?,
                  tree_reply_enabled=?,assessment_reminder_enabled=?,mood_reminder_enabled=?,version=version+1 WHERE account_id=?
                """,value(input.bookingEnabled(),old.get("bookingEnabled")),value(input.followUpEnabled(),old.get("followUpEnabled")),
                value(input.feedbackEnabled(),old.get("feedbackEnabled")),value(input.treeReplyEnabled(),old.get("treeReplyEnabled")),
                value(input.assessmentReminderEnabled(),old.get("assessmentReminderEnabled")),value(input.moodReminderEnabled(),old.get("moodReminderEnabled")),account);
        return preferences(account);
    }
    private Object value(Boolean next,Object previous){return next==null?previous:next;}

    public PageResult<Map<String, Object>> list(AuthPrincipal actor, PageQuery page, String type, Boolean unread) {
        Filter filter = new Filter().add("recipient_account_id=? AND deleted_at IS NULL", actor.accountId())
                .optional("type=?", type);
        if (unread != null) filter.add(unread ? "read_at IS NULL" : "read_at IS NOT NULL");
        return repo.page(SELECT, "FROM notification", filter, "created_at DESC,id DESC", page);
    }

    public long unread(String account) {
        return repo.count("""
                SELECT COUNT(*) FROM notification
                WHERE recipient_account_id=? AND read_at IS NULL AND deleted_at IS NULL
                """, account);
    }

    @Transactional
    public void delete(AuthPrincipal actor, String id) {
        int changed = repo.update("""
                UPDATE notification SET deleted_at=?
                WHERE id=? AND recipient_account_id=? AND deleted_at IS NULL
                """, now(), id, actor.accountId());
        if (changed == 0) throw new BusinessException(ErrorCode.NOT_FOUND);
    }

    @Transactional
    public Map<String, Object> read(AuthPrincipal actor, String id) {
        repo.update("""
                UPDATE notification SET read_at=?
                WHERE id=? AND recipient_account_id=? AND read_at IS NULL AND deleted_at IS NULL
                """, now(), id, actor.accountId());
        return repo.one(SELECT + " FROM notification WHERE id=? AND recipient_account_id=? AND deleted_at IS NULL",
                id, actor.accountId());
    }

    @Transactional
    public long readAll(AuthPrincipal actor, String type) {
        String sql = """
                UPDATE notification SET read_at=?
                WHERE recipient_account_id=? AND read_at IS NULL AND deleted_at IS NULL
                """;
        return type == null || type.isBlank() ? repo.update(sql, now(), actor.accountId())
                : repo.update(sql + " AND type=?", now(), actor.accountId(), type);
    }
}
