package com.campus.mental.support;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.consultation.FollowUpService;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import static com.campus.mental.support.SupportRepository.*;
import static com.campus.mental.support.SupportRequests.*;

@Service
public class EmergencyService {
    private static final String SELECT="""
            SELECT e.id,e.student_id studentId,e.message,e.contact_phone contactPhone,e.preferred_contact_method preferredContactMethod,
                e.status,e.handler_teacher_id handlerTeacherId,e.created_at createdAt,e.accepted_at acceptedAt,e.closed_at closedAt,
                e.updated_at updatedAt,e.escalated_at escalatedAt,e.version,s.name studentName,s.student_number studentNumber,s.college,s.grade
            """;
    private static final String FROM="FROM emergency_request e JOIN student s ON s.id=e.student_id";
    private static final String TRANSFER="""
            SELECT x.id,x.request_id requestId,x.from_teacher_id fromTeacherId,x.to_teacher_id toTeacherId,
                f.name fromTeacherName,t.name toTeacherName,x.status,x.reason,x.created_at createdAt,x.responded_at respondedAt
            FROM emergency_transfer x JOIN teacher f ON f.id=x.from_teacher_id JOIN teacher t ON t.id=x.to_teacher_id
            """;
    private final SupportRepository repo;
    private final EmergencySettingsService settings;
    private final NotificationService notify;
    private final FollowUpService followups;
    private final AuditService audit;

    public EmergencyService(SupportRepository repo,EmergencySettingsService settings,NotificationService notify,
                            FollowUpService followups,AuditService audit){
        this.repo=repo;this.settings=settings;this.notify=notify;this.followups=followups;this.audit=audit;
    }

    @Transactional
    public Map<String,Object> submit(AuthPrincipal actor,EmergencyInput input,String key){
        String student=actor.studentId();
        repo.one("SELECT id FROM student WHERE id=? FOR UPDATE",student);
        if(key==null||key.isBlank())key=id();
        if(key.length()>128)throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        String hash=Secrets.sha256(repo.encode(input));
        var old=repo.optional("SELECT id,request_hash requestHash FROM emergency_request WHERE student_id=? AND request_key=?",student,key);
        if(old.isPresent()){
            if(!hash.equals(old.get().get("requestHash")))throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
            return studentDetail(actor,(String)old.get().get("id"));
        }
        var receivers=settings.receivers();
        require(!receivers.isEmpty(),"当前学校未配置有效接收教师，请通过学校公布的联系方式寻求支持");
        String id=id();
        repo.update("""
                INSERT INTO emergency_request(id,student_id,message,contact_phone,preferred_contact_method,status,request_key,request_hash,created_at,updated_at)
                VALUES(?,?,?,?,?,'WAITING_ACK',?,?,?,?)
                """,id,student,input.message(),input.contactPhone(),input.preferredContactMethod(),key,hash,now(),now());
        history(id,"SUBMIT",null,"WAITING_ACK",actor.accountId(),null,null,null);
        for(var receiver:receivers)notify.publish((String)receiver.get("accountId"),"EMERGENCY","有新的主动求助",
                "请查看求助待接收队列并按学校流程处理。","EMERGENCY",id,"EMERGENCY_SUBMIT:"+id);
        repo.update("""
                INSERT INTO async_task(id,task_type,deduplication_key,target_type,target_id,payload,status,next_run_at,created_at,updated_at)
                VALUES(?,'EMERGENCY_ACK_TIMEOUT',?,'EMERGENCY',?,?,'PENDING',?,?,?)
                """,id(),id,id,repo.encode(Map.of("requestId",id)),ts(Instant.now().plusSeconds(settings.timeout())),now(),now());
        return studentDetail(actor,id);
    }

    public PageResult<Map<String,Object>> studentList(AuthPrincipal actor,PageQuery page){
        var result=repo.page(SELECT,FROM,new Filter().add("e.student_id=?",actor.studentId()),"e.created_at DESC,e.id DESC",page);
        List<Map<String,Object>> rows=result.items().stream().map(this::studentView).toList();
        return new PageResult<>(rows,result.page(),result.pageSize(),result.total());
    }
    public Map<String,Object> studentDetail(AuthPrincipal actor,String id){
        return studentView(repo.one(SELECT+" "+FROM+" WHERE e.id=? AND e.student_id=?",id,actor.studentId()));
    }
    private Map<String,Object> studentView(Map<String,Object> row){
        String id=(String)row.get("id");
        Map<String,Object> answer=summary(row);
        answer.put("message",row.get("message"));answer.put("contactPhone",row.get("contactPhone"));
        answer.put("preferredContactMethod",row.get("preferredContactMethod"));answer.put("updatedAt",row.get("updatedAt"));
        answer.put("closedAt",row.get("closedAt"));
        Object handler=row.get("handlerTeacherId");
        answer.put("handlerContact",handler==null?null:repo.one("SELECT id,name,title,contact_phone contactPhone FROM teacher WHERE id=?",handler));
        answer.put("progress",repo.list("""
                SELECT action,to_status toStatus,created_at createdAt FROM emergency_history
                WHERE request_id=? AND action IN ('SUBMIT','CLAIM','ACCEPT_TRANSFER','CLOSE','ACK_TIMEOUT') ORDER BY created_at,id
                """,id));
        boolean delivered=repo.count("SELECT COUNT(*) FROM notification_attempt WHERE request_id=? AND status='SENT'",id)>0;
        answer.put("notificationStatus",delivered?"SENT":"PENDING");
        return answer;
    }

    private Filter staffFilter(AuthPrincipal actor){
        String teacher=actor.teacherId();
        return new Filter().add("""
                (e.handler_teacher_id=? OR (?=TRUE AND e.status='WAITING_ACK')
                  OR EXISTS(SELECT 1 FROM emergency_transfer x WHERE x.request_id=e.id AND x.to_teacher_id=? AND x.status='PENDING'))
                """,teacher,settings.isReceiver(teacher),teacher);
    }
    public PageResult<Map<String,Object>> staffList(AuthPrincipal actor,PageQuery page,String status){
        var result=repo.page(SELECT,FROM,staffFilter(actor).optional("e.status=?",status),"e.created_at DESC,e.id DESC",page);
        List<Map<String,Object>> rows=result.items().stream().map(row->staffView(actor,row,false)).toList();
        return new PageResult<>(rows,result.page(),result.pageSize(),result.total());
    }
    public Map<String,Object> staffDetail(AuthPrincipal actor,String id){
        Filter filter=staffFilter(actor).add("e.id=?",id);
        return staffView(actor,repo.one(SELECT+" "+FROM+filter.sql(),filter.values()),true);
    }
    private Map<String,Object> summary(Map<String,Object> row){
        Map<String,Object> result=new LinkedHashMap<>();
        for(String key:List.of("id","status","createdAt","version","escalatedAt"))result.put(key,row.get(key));
        Instant until=row.get("acceptedAt") instanceof Instant t?t:Instant.now();
        result.put("waitingSeconds",Math.max(0,Duration.between((Instant)row.get("createdAt"),until).toSeconds()));
        return result;
    }
    private Map<String,Object> staffView(AuthPrincipal actor,Map<String,Object> row,boolean detail){
        Map<String,Object> result=summary(row);
        String id=(String)row.get("id");
        String teacher=actor.teacherId();
        var transfer=repo.optional(TRANSFER+" WHERE x.request_id=? AND x.status='PENDING'",id);
        boolean owner=teacher.equals(row.get("handlerTeacherId"));
        boolean target=transfer.isPresent()&&teacher.equals(transfer.get().get("toTeacherId"));
        result.put("isHandler",owner);result.put("canClaim","WAITING_ACK".equals(row.get("status"))&&settings.isReceiver(teacher));
        result.put("pendingTransferId",target?transfer.get().get("id"):null);
        result.put("canRespondTransfer",target&&settings.isReceiver(teacher));
        if(owner){
            result.put("studentId",row.get("studentId"));
            result.put("student",Map.of("name",row.get("studentName"),"studentNumber",row.get("studentNumber"),"college",row.get("college"),"grade",row.get("grade")));
            result.put("handlerTeacherId",teacher);
            if(detail){
                result.put("message",row.get("message"));result.put("contactPhone",row.get("contactPhone"));
                result.put("preferredContactMethod",row.get("preferredContactMethod"));result.put("acceptedAt",row.get("acceptedAt"));
                result.put("closedAt",row.get("closedAt"));result.put("transfer",transfer.orElse(null));
                result.put("history",repo.list("""
                        SELECT id,action,from_status fromStatus,to_status toStatus,note,created_at createdAt,from_teacher_id fromTeacherId,to_teacher_id toTeacherId
                        FROM emergency_history WHERE request_id=? ORDER BY created_at,id
                        """,id));
                result.put("followUpCaseId",repo.optional("SELECT id FROM follow_up_case WHERE source_emergency_request_id=? AND teacher_id=? ORDER BY opened_at DESC LIMIT 1",id,teacher).map(x->x.get("id")).orElse(null));
                audit.record(actor,"READ","EMERGENCY",id,"工单处置","SUCCESS");
            }
        }
        return result;
    }

    private Map<String,Object> lock(String id){return repo.one(SELECT+" "+FROM+" WHERE e.id=? FOR UPDATE",id);}
    private Map<String,Object> own(AuthPrincipal actor,String id,long expected){
        var row=lock(id);
        if(!actor.teacherId().equals(row.get("handlerTeacherId")))throw new BusinessException(ErrorCode.NOT_FOUND);
        version(row,expected);
        require(List.of("IN_PROGRESS","TRANSFERRED").contains(row.get("status")),"求助工单已结束");
        return row;
    }
    private void updateVersion(String id){
        repo.update("UPDATE emergency_request SET updated_at=?,version=version+1 WHERE id=?",now(),id);
    }
    private void history(String id,String action,String from,String to,String actor,String fromTeacher,String toTeacher,String note){
        repo.update("""
                INSERT INTO emergency_history(id,request_id,action,from_status,to_status,actor_account_id,from_teacher_id,to_teacher_id,note,created_at)
                VALUES(?,?,?,?,?,?,?,?,?,?)
                """,id(),id,action,from,to,actor,fromTeacher,toTeacher,note,now());
    }
    private void studentNotice(Map<String,Object> row,String title,String key){
        notify.publish(notify.studentAccount((String)row.get("studentId")),"EMERGENCY",title,"您的求助处理进度已更新，请查看记录。",
                "EMERGENCY",(String)row.get("id"),key);
    }

    @Transactional
    public Map<String,Object> claim(AuthPrincipal actor,String id,Version input){
        if(!settings.isReceiver(actor.teacherId()))throw new BusinessException(ErrorCode.FORBIDDEN);
        var row=lock(id);
        version(row,input.version());
        require("WAITING_ACK".equals(row.get("status")),"工单已被接收");
        repo.update("UPDATE emergency_request SET status='IN_PROGRESS',handler_teacher_id=?,accepted_at=?,updated_at=?,version=version+1 WHERE id=? AND status='WAITING_ACK'",
                actor.teacherId(),now(),now(),id);
        history(id,"CLAIM","WAITING_ACK","IN_PROGRESS",actor.accountId(),null,actor.teacherId(),null);
        studentNotice(row,"学校已接收求助","EMERGENCY_CLAIM:"+id);
        return staffDetail(actor,id);
    }
    @Transactional
    public Map<String,Object> note(AuthPrincipal actor,String id,EmergencyNote input){
        var row=own(actor,id,input.version());
        updateVersion(id);
        history(id,"NOTE",(String)row.get("status"),(String)row.get("status"),actor.accountId(),actor.teacherId(),null,input.note());
        return staffDetail(actor,id);
    }
    public List<Map<String,Object>> candidates(AuthPrincipal actor,String id){
        var row=repo.one(SELECT+" "+FROM+" WHERE e.id=? AND e.handler_teacher_id=?",id,actor.teacherId());
        require(List.of("IN_PROGRESS","TRANSFERRED").contains(row.get("status")),"工单已关闭");
        return settings.receivers().stream().filter(item->!actor.teacherId().equals(item.get("id")))
                .map(item->Map.of("id",item.get("id"),"name",item.get("name"))).toList();
    }
    @Transactional
    public Map<String,Object> propose(AuthPrincipal actor,String id,Transfer input){
        var row=own(actor,id,input.version());
        require(!actor.teacherId().equals(input.toTeacherId())&&settings.isReceiver(input.toTeacherId()),"目标教师不具备接收资格");
        require(repo.count("SELECT COUNT(*) FROM emergency_transfer WHERE active_request_id=?",id)==0,"已有待确认移交");
        String transfer=id();
        repo.update("""
                INSERT INTO emergency_transfer(id,request_id,active_request_id,from_teacher_id,to_teacher_id,status,reason,created_at)
                VALUES(?,?,?,?,?,'PENDING',?,?)
                """,transfer,id,id,actor.teacherId(),input.toTeacherId(),input.reason(),now());
        updateVersion(id);
        history(id,"PROPOSE_TRANSFER",(String)row.get("status"),(String)row.get("status"),actor.accountId(),actor.teacherId(),input.toTeacherId(),input.reason());
        notify.publish(notify.teacherAccount(input.toTeacherId()),"EMERGENCY","有待确认的求助移交","请查看待确认移交摘要。",
                "EMERGENCY",id,"EMERGENCY_TRANSFER:"+transfer);
        return staffDetail(actor,id);
    }

    private Map<String,Object> pending(String id,String transfer){
        return repo.one(TRANSFER+" WHERE x.id=? AND x.request_id=? AND x.status='PENDING'",transfer,id);
    }
    private void finishTransfer(String id,String status){
        repo.update("UPDATE emergency_transfer SET status=?,active_request_id=NULL,responded_at=? WHERE id=?",status,now(),id);
    }

    @Transactional
    public Map<String,Object> respond(AuthPrincipal actor,String id,TransferResponse input){
        var row=lock(id);
        version(row,input.version());
        var transfer=pending(id,input.transferId());
        if(!actor.teacherId().equals(transfer.get("toTeacherId"))||!settings.isReceiver(actor.teacherId()))throw new BusinessException(ErrorCode.FORBIDDEN);
        require(Objects.equals(row.get("handlerTeacherId"),transfer.get("fromTeacherId"))&&List.of("IN_PROGRESS","TRANSFERRED").contains(row.get("status")),"移交已失效");
        String previous=(String)row.get("handlerTeacherId");
        finishTransfer(input.transferId(),input.accept()?"ACCEPTED":"REJECTED");
        if(input.accept()){
            repo.update("UPDATE emergency_request SET status='TRANSFERRED',handler_teacher_id=?,updated_at=?,version=version+1 WHERE id=?",actor.teacherId(),now(),id);
            history(id,"ACCEPT_TRANSFER",(String)row.get("status"),"TRANSFERRED",actor.accountId(),previous,actor.teacherId(),null);
            studentNotice(row,"求助处理教师已更新","EMERGENCY_TRANSFER_ACCEPT:"+input.transferId());
        }else{
            updateVersion(id);
            history(id,"REJECT_TRANSFER",(String)row.get("status"),(String)row.get("status"),actor.accountId(),previous,actor.teacherId(),null);
        }
        notify.publish(notify.teacherAccount(previous),"EMERGENCY",input.accept()?"求助移交已接收":"求助移交已拒绝","请查看当前工单处理进度。",
                "EMERGENCY",id,"EMERGENCY_TRANSFER_RESPONSE:"+input.transferId());
        return input.accept()?staffDetail(actor,id):summary(lock(id));
    }
    @Transactional
    public Map<String,Object> cancelTransfer(AuthPrincipal actor,String id,TransferCancel input){
        var row=own(actor,id,input.version());
        var transfer=pending(id,input.transferId());
        if(!actor.teacherId().equals(transfer.get("fromTeacherId")))throw new BusinessException(ErrorCode.NOT_FOUND);
        finishTransfer(input.transferId(),"CANCELLED");
        updateVersion(id);
        history(id,"CANCEL_TRANSFER",(String)row.get("status"),(String)row.get("status"),actor.accountId(),actor.teacherId(),(String)transfer.get("toTeacherId"),input.reason());
        notify.publish(notify.teacherAccount((String)transfer.get("toTeacherId")),"EMERGENCY","求助移交已取消","该移交已结束。",
                "EMERGENCY",id,"EMERGENCY_TRANSFER_CANCEL:"+input.transferId());
        return staffDetail(actor,id);
    }
    @Transactional
    public Map<String,Object> close(AuthPrincipal actor,String id,EmergencyClose input){
        repo.one("SELECT id FROM consultation_guard WHERE id=1 FOR UPDATE");
        var row=own(actor,id,input.version());
        require(repo.count("SELECT COUNT(*) FROM emergency_transfer WHERE active_request_id=?",id)==0,"请先处理待确认移交");
        repo.update("UPDATE emergency_request SET status='CLOSED',closed_at=?,updated_at=?,version=version+1 WHERE id=?",now(),now(),id);
        history(id,"CLOSE",(String)row.get("status"),"CLOSED",actor.accountId(),actor.teacherId(),null,input.note());
        Map<String,Object> followUp=Boolean.TRUE.equals(input.followUpRequired())?followups.ensureEmergencyCase(actor,(String)row.get("studentId"),id,"求助结束后继续跟进"):null;
        studentNotice(row,"求助工单已结束","EMERGENCY_CLOSE:"+id);
        var result=staffDetail(actor,id);
        if(followUp!=null)result.put("followUpCaseId",followUp.get("id"));
        return result;
    }
}
