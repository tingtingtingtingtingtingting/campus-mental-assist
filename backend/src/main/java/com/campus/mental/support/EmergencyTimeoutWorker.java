package com.campus.mental.support;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import static com.campus.mental.support.SupportRepository.*;

@Service
public class EmergencyTimeoutWorker {
    private final SupportRepository repo;
    private final EmergencySettingsService settings;
    private final NotificationService notifications;
    public EmergencyTimeoutWorker(SupportRepository repo,EmergencySettingsService settings,NotificationService notifications){
        this.repo=repo;this.settings=settings;this.notifications=notifications;
    }

    @Scheduled(fixedDelayString="${campus.emergency.timeout-check-ms:30000}")
    @Transactional
    public void process(){
        var tasks=repo.list("""
                SELECT id,target_id targetId,attempt,max_attempts maxAttempts FROM async_task
                WHERE task_type='EMERGENCY_ACK_TIMEOUT' AND status='PENDING' AND next_run_at<=?
                ORDER BY next_run_at,id LIMIT 20 FOR UPDATE
                """,now());
        for(var task:tasks){
            String id=(String)task.get("targetId"),taskId=(String)task.get("id");
            var request=repo.optional("SELECT status,escalated_at escalatedAt FROM emergency_request WHERE id=? FOR UPDATE",id);
            if(request.isEmpty()||!"WAITING_ACK".equals(request.get().get("status"))){
                repo.update("UPDATE async_task SET status='CANCELLED',updated_at=?,version=version+1 WHERE id=?",now(),taskId);
                continue;
            }
            var receivers=settings.receivers();
            if(request.get().get("escalatedAt")==null){
                repo.update("UPDATE emergency_request SET escalated_at=?,updated_at=?,version=version+1 WHERE id=?",now(),now(),id);
                repo.update("""
                        INSERT INTO emergency_history(id,request_id,action,from_status,to_status,created_at)
                        VALUES(?,?,'ACK_TIMEOUT','WAITING_ACK','WAITING_ACK',?)
                        """,id(),id,now());
            }
            if(receivers.isEmpty()){
                int attempt=((Number)task.get("attempt")).intValue()+1;
                boolean exhausted=attempt>=((Number)task.get("maxAttempts")).intValue();
                repo.update("""
                        INSERT INTO notification_attempt(id,target_type,target_id,request_id,recipient_ref,channel,status,attempted_at,retry_count,failure_reason)
                        VALUES(?,'EMERGENCY',?,?,'RECEIVER_GROUP','IN_APP','FAILED',?,?,'NO_ACTIVE_RECEIVERS')
                        """,id(),id,id,now(),attempt);
                repo.update("UPDATE async_task SET status=?,attempt=?,next_run_at=?,last_error_code='NO_ACTIVE_RECEIVERS',updated_at=?,version=version+1 WHERE id=?",
                        exhausted?"FAILED":"PENDING",attempt,ts(Instant.now().plusSeconds(60)),now(),taskId);
                continue;
            }
            for(var receiver:receivers)notifications.publish((String)receiver.get("accountId"),"EMERGENCY","有求助超过接收时限",
                    "请优先查看待接收工单，并按学校备用联络流程处理。","EMERGENCY",id,"EMERGENCY_TIMEOUT:"+id);
            repo.update("UPDATE async_task SET status='SUCCEEDED',attempt=attempt+1,updated_at=?,version=version+1 WHERE id=?",now(),taskId);
        }
    }
}
