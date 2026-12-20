package com.campus.mental.support;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.Map;
import static com.campus.mental.support.SupportRepository.*;

@Service
public class FollowUpReminderWorker {
    private final SupportRepository repo;
    private final NotificationService notify;
    public FollowUpReminderWorker(SupportRepository repo,NotificationService notify){this.repo=repo;this.notify=notify;}

    public void schedule(Map<String,Object> task){
        String id=(String)task.get("id"),key=id+":"+task.get("version");
        repo.update("""
                INSERT INTO async_task(id,task_type,deduplication_key,target_type,target_id,payload,status,next_run_at,created_at,updated_at)
                VALUES(?,'FOLLOW_UP_REMINDER',?,'FOLLOW_UP',?,?,'PENDING',?,?,?) ON DUPLICATE KEY UPDATE id=id
                """,id(),key,id,repo.encode(Map.of("version",task.get("version"))),ts((Instant)task.get("scheduledAt")),now(),now());
        notify.publish(notify.studentAccount((String)task.get("studentId")),"FOLLOW_UP","后续支持安排已更新",
                "学校心理教师已更新后续支持安排。","FOLLOW_UP",id,"FOLLOW_UP_UPDATE:"+key);
    }
    @Scheduled(fixedDelayString="${campus.notifications.follow-up-check-ms:60000}")
    @Transactional
    public void process(){
        // Same lock order as consultation changes.
        repo.one("SELECT id FROM consultation_guard WHERE id=1 FOR UPDATE");
        var tasks=repo.list("""
                SELECT id,target_id targetId,deduplication_key eventKey FROM async_task
                WHERE task_type='FOLLOW_UP_REMINDER' AND status='PENDING' AND next_run_at<=? ORDER BY next_run_at,id LIMIT 30 FOR UPDATE
                """,now());
        for(var task:tasks){
            String id=(String)task.get("targetId");
            var current=repo.optional("SELECT id,teacher_id teacherId,student_id studentId,status,version FROM follow_up WHERE id=?",id);
            boolean valid=current.isPresent()&&"PENDING".equals(current.get().get("status"))&&(id+":"+current.get().get("version")).equals(task.get("eventKey"));
            if(valid){
                var row=current.get();
                notify.publish(notify.teacherAccount((String)row.get("teacherId")),"FOLLOW_UP","随访任务已到期",
                        "请查看随访安排并记录处理结果。","FOLLOW_UP",id,"FOLLOW_UP_DUE:"+task.get("eventKey"));
                notify.publish(notify.studentAccount((String)row.get("studentId")),"FOLLOW_UP","后续支持安排提醒",
                        "学校心理教师的后续支持安排已到期。","FOLLOW_UP",id,"FOLLOW_UP_DUE:"+task.get("eventKey"));
            }
            repo.update("UPDATE async_task SET status=?,updated_at=?,version=version+1 WHERE id=?",valid?"SUCCEEDED":"CANCELLED",now(),task.get("id"));
        }
    }
}
