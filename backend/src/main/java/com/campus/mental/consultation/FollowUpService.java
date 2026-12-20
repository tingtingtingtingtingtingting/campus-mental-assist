package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.support.FollowUpReminderWorker;
import com.campus.mental.support.NotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;
import static com.campus.mental.consultation.ConsultationRequests.*;

@Service
public class FollowUpService {
    private static final String CASE_SELECT="""
            SELECT c.id,c.student_id studentId,c.teacher_id teacherId,s.name studentName,c.source_booking_id sourceBookingId,
                c.source_emergency_request_id sourceEmergencyRequestId,c.status,c.opened_at openedAt,c.closed_at closedAt,
                c.reason,c.close_reason closeReason,c.version
            """;
    private static final String CASE_FROM="FROM follow_up_case c JOIN student s ON s.id=c.student_id";
    private static final String TASK_SELECT="""
            SELECT f.id,f.case_id caseId,f.student_id studentId,f.teacher_id teacherId,s.name studentName,f.scheduled_at scheduledAt,
                f.purpose,f.status,f.result,f.completed_at completedAt,f.created_at createdAt,f.version
            """;
    private static final String TASK_FROM="FROM follow_up f JOIN student s ON s.id=f.student_id";
    private final ConsultationRepository repo;
    private final AuditService audit;
    private final FollowUpReminderWorker reminders;
    private final NotificationService notifications;
    public FollowUpService(ConsultationRepository repo,AuditService audit,FollowUpReminderWorker reminders,NotificationService notifications){
        this.repo=repo;this.audit=audit;this.reminders=reminders;this.notifications=notifications;
    }

    public void requireRelation(String teacher,String student){
        long n=repo.count("""
                SELECT COUNT(*) FROM student s WHERE s.id=? AND
                (EXISTS(SELECT 1 FROM student_assignment a WHERE a.student_id=s.id AND a.teacher_id=? AND a.ended_at IS NULL)
                OR EXISTS(SELECT 1 FROM booking b WHERE b.student_id=s.id AND b.teacher_id=?)
                OR EXISTS(SELECT 1 FROM emergency_request e WHERE e.student_id=s.id AND e.handler_teacher_id=? AND e.status='CLOSED'))
                """,student,teacher,teacher,teacher);
        if(n==0)throw new BusinessException(ErrorCode.NOT_FOUND);
    }

    public PageResult<Map<String,Object>> cases(AuthPrincipal actor,String student,String status,PageQuery page){
        return repo.page(CASE_SELECT,CASE_FROM,new Filter().add("c.teacher_id=?",actor.teacherId()).optional("c.student_id=?",student).optional("c.status=?",status),
                "c.opened_at DESC,c.id DESC",page);
    }
    public Map<String,Object> caseDetail(AuthPrincipal actor,String id){
        var row=ownCase(actor,id);
        row.put("tasks",repo.list(TASK_SELECT+" "+TASK_FROM+" WHERE f.case_id=? AND f.teacher_id=? ORDER BY f.scheduled_at,f.id",id,actor.teacherId()));
        return row;
    }
    private Map<String,Object> ownCase(AuthPrincipal actor,String id){
        return repo.one(CASE_SELECT+" "+CASE_FROM+" WHERE c.id=? AND c.teacher_id=?",id,actor.teacherId());
    }
    public PageResult<Map<String,Object>> tasks(AuthPrincipal actor,String caseId,String student,String status,LocalDate from,LocalDate to,PageQuery page){
        Filter filter=ConsultationDates.filter(new Filter().add("f.teacher_id=?",actor.teacherId()).optional("f.case_id=?",caseId)
                .optional("f.student_id=?",student).optional("f.status=?",status),"f.scheduled_at",from,to);
        return repo.page(TASK_SELECT,TASK_FROM,filter,"f.scheduled_at DESC,f.id DESC",page);
    }
    public Map<String,Object> task(AuthPrincipal actor,String id){
        return repo.one(TASK_SELECT+" "+TASK_FROM+" WHERE f.id=? AND f.teacher_id=?",id,actor.teacherId());
    }
    @Transactional
    public Map<String,Object> createCase(AuthPrincipal actor,NewCase input){
        repo.lockSchedule();
        requireRelation(actor.teacherId(),input.studentId());
        if(input.sourceEmergencyRequestId()!=null){
            if(input.sourceBookingId()!=null)throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
            return ensureEmergencyCase(actor,input.studentId(),input.sourceEmergencyRequestId(),input.reason());
        }
        if(input.sourceBookingId()!=null)repo.one("SELECT id FROM booking WHERE id=? AND student_id=? AND teacher_id=? AND status='COMPLETED'",
                input.sourceBookingId(),input.studentId(),actor.teacherId());
        return ensureCase(actor,input.studentId(),input.sourceBookingId(),input.reason());
    }
    public Map<String,Object> ensureCase(AuthPrincipal actor,String student,String booking,String reason){
        return ensureCase(actor,student,booking,null,reason);
    }
    public Map<String,Object> ensureEmergencyCase(AuthPrincipal actor,String student,String emergency,String reason){
        repo.one("SELECT id FROM emergency_request WHERE id=? AND student_id=? AND handler_teacher_id=? AND status='CLOSED'",
                emergency,student,actor.teacherId());
        return ensureCase(actor,student,null,emergency,reason);
    }
    private Map<String,Object> ensureCase(AuthPrincipal actor,String student,String booking,String emergency,String reason){
        var exists=repo.optional(CASE_SELECT+" "+CASE_FROM+" WHERE c.teacher_id=? AND c.active_student_id=?",actor.teacherId(),student);
        if(exists.isPresent())return exists.get();
        String id=id();
        repo.update("""
                INSERT INTO follow_up_case(id,student_id,teacher_id,active_student_id,source_booking_id,source_emergency_request_id,status,opened_at,reason)
                VALUES(?,?,?,?,?,?,'OPEN',?,?)
                """,id,student,actor.teacherId(),student,booking,emergency,now(),reason);
        audit.record(actor,"OPEN_FOLLOWUP","FOLLOW_UP_CASE",id,reason,"SUCCESS");
        return ownCase(actor,id);
    }
    @Transactional
    public Map<String,Object> close(AuthPrincipal actor,String id,CloseCase input){
        repo.lockSchedule();
        var row=ownCase(actor,id);version(row,input.version());
        require("OPEN".equals(row.get("status")),"该跟进已结束");
        require(repo.count("SELECT COUNT(*) FROM follow_up WHERE case_id=? AND status='PENDING'",id)==0,"请先完成或取消剩余随访任务");
        repo.update("UPDATE follow_up_case SET status='CLOSED',active_student_id=NULL,closed_at=?,close_reason=?,version=version+1 WHERE id=?",now(),input.closeReason(),id);
        audit.record(actor,"CLOSE_FOLLOWUP","FOLLOW_UP_CASE",id,input.closeReason(),"SUCCESS");
        return ownCase(actor,id);
    }
    @Transactional
    public Map<String,Object> createTask(AuthPrincipal actor,NewFollowUp input){
        repo.lockSchedule();
        return createTaskLocked(actor,input.caseId(),input.scheduledAt(),input.purpose());
    }
    public Map<String,Object> createTaskLocked(AuthPrincipal actor,String caseId,Instant scheduledAt,String purpose){
        var row=ownCase(actor,caseId);
        require("OPEN".equals(row.get("status")),"跟进已结束");
        if(!scheduledAt.isAfter(Instant.now())||purpose==null||purpose.isBlank())throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请安排未来随访时间并填写目的",null);
        String id=id();
        repo.update("INSERT INTO follow_up(id,case_id,student_id,teacher_id,scheduled_at,purpose,status,created_at) VALUES(?,?,?,?,?,?,'PENDING',?)",
                id,caseId,row.get("studentId"),actor.teacherId(),ts(scheduledAt),purpose,now());
        var created=task(actor,id);
        reminders.schedule(created);
        return created;
    }
    @Transactional
    public Map<String,Object> patch(AuthPrincipal actor,String id,EditFollowUp input){
        repo.lockSchedule();
        var row=task(actor,id);version(row,input.version());
        require("PENDING".equals(row.get("status")),"仅待办任务可以修改");
        Instant time=input.scheduledAt()==null?(Instant)row.get("scheduledAt"):input.scheduledAt();
        String purpose=input.purpose()==null?(String)row.get("purpose"):input.purpose();
        if(!time.isAfter(Instant.now())||purpose.isBlank())throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        repo.update("UPDATE follow_up SET scheduled_at=?,purpose=?,version=version+1 WHERE id=?",ts(time),purpose,id);
        var updated=task(actor,id);
        reminders.schedule(updated);
        return updated;
    }
    @Transactional
    public Map<String,Object> finish(AuthPrincipal actor,String id,long version,String state,String result){
        repo.lockSchedule();
        var row=task(actor,id);version(row,version);
        require("PENDING".equals(row.get("status")),"仅待办任务可以处理");
        if(result==null||result.isBlank())throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写处理结果或取消原因",null);
        repo.update("UPDATE follow_up SET status=?,result=?,completed_at=?,version=version+1 WHERE id=?",state,result,now(),id);
        audit.record(actor,state,"FOLLOW_UP",id,null,"SUCCESS");
        notifications.publish(notifications.studentAccount((String)row.get("studentId")),"FOLLOW_UP","后续支持安排已更新",
                "后续支持安排状态已更新。","FOLLOW_UP",id,"FOLLOW_UP_FINISH:"+id+":"+version);
        return task(actor,id);
    }
}
