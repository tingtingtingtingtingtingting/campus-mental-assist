package com.campus.mental.support;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.common.time.BusinessTime;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.*;
import static com.campus.mental.support.SupportRepository.*;
import static com.campus.mental.support.SupportRequests.*;

@Service
public class FeedbackService {
    private static final String SELECT="""
            SELECT f.id,f.title,f.content,f.type,f.status,f.reply,f.created_at createdAt,f.updated_at updatedAt,f.handled_at handledAt
            """;
    private static final String ADMIN_SELECT=SELECT+"""
            ,f.student_id studentId,s.name studentName,s.student_number studentNumber,s.college,f.contact_phone contactPhone,
            a.account handlerName,f.version
            """;
    private static final String FROM="FROM feedback f JOIN student s ON s.id=f.student_id LEFT JOIN account a ON a.id=f.handled_by_account_id";
    private final SupportRepository repo;
    private final NotificationService notify;
    private final AuditService audit;
    public FeedbackService(SupportRepository repo,NotificationService notify,AuditService audit){
        this.repo=repo;this.notify=notify;this.audit=audit;
    }

    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,FeedbackInput input,String key){
        String title=input.title()==null?"":input.title().trim(),content=input.content()==null?"":input.content().trim();
        if(title.isBlank()&&content.isBlank())throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写标题或正文",null);
        if(key==null||key.isBlank())key=id();
        if(key.length()>128)throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        repo.one("SELECT id FROM student WHERE id=? FOR UPDATE",actor.studentId());
        String hash=Secrets.sha256(repo.encode(input));
        var existing=repo.optional("SELECT id,request_hash requestHash FROM feedback WHERE student_id=? AND request_key=?",actor.studentId(),key);
        if(existing.isPresent()){
            if(!hash.equals(existing.get().get("requestHash")))throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
            return studentDetail(actor,(String)existing.get().get("id"));
        }
        String id=id();
        repo.update("""
                INSERT INTO feedback(id,student_id,title,content,type,contact_phone,status,created_at,updated_at,request_key,request_hash)
                VALUES(?,?,?,?,?,?,'PENDING',?,?,?,?)
                """,id,actor.studentId(),title,content,input.type(),input.contactPhone(),now(),now(),key,hash);
        history(id,"SUBMIT",actor.accountId(),null);
        return studentDetail(actor,id);
    }
    public PageResult<Map<String,Object>> studentList(AuthPrincipal actor,PageQuery page){
        return repo.page(SELECT,FROM,new Filter().add("f.student_id=?",actor.studentId()),"f.created_at DESC,f.id DESC",page);
    }
    public Map<String,Object> studentDetail(AuthPrincipal actor,String id){
        var result=repo.one(SELECT+" "+FROM+" WHERE f.id=? AND f.student_id=?",id,actor.studentId());
        result.put("history",repo.list("SELECT action,reply,created_at createdAt FROM feedback_history WHERE feedback_id=? ORDER BY created_at,id",id));
        return result;
    }
    public PageResult<Map<String,Object>> list(PageQuery page,String keyword,String status,String type,LocalDate from,LocalDate to){
        Filter filter=new Filter().optional("f.status=?",status).optional("f.type=?",type);
        if(keyword!=null&&!keyword.isBlank())filter.add("(f.title LIKE ? OR f.content LIKE ?)","%"+keyword+"%","%"+keyword+"%");
        if(from!=null)filter.add("f.created_at>=?",ts(BusinessTime.startOfDay(from)));
        if(to!=null)filter.add("f.created_at<?",ts(BusinessTime.endExclusive(to)));
        if(from!=null&&to!=null&&from.isAfter(to))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return repo.page(ADMIN_SELECT,FROM,filter,"f.created_at DESC,f.id DESC",page);
    }
    public Map<String,Object> adminDetail(String id){
        var row=repo.one(ADMIN_SELECT+" "+FROM+" WHERE f.id=?",id);
        row.put("history",repo.list("""
                SELECT h.action,h.reply,h.created_at createdAt,a.account actorName FROM feedback_history h
                LEFT JOIN account a ON a.id=h.actor_account_id WHERE h.feedback_id=? ORDER BY h.created_at,h.id
                """,id));
        return row;
    }
    @Transactional
    public Map<String,Object> act(AuthPrincipal actor,String id,FeedbackAction input,boolean resolve){
        var row=repo.one(ADMIN_SELECT+" "+FROM+" WHERE f.id=? FOR UPDATE",id);
        version(row,input.version());
        require(!"RESOLVED".equals(row.get("status")),"反馈已处理完成");
        String reply=input.reply()==null?"":input.reply().trim();
        if(resolve&&reply.isBlank())throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写处理回复",null);
        String next=resolve?"RESOLVED":"PROCESSING";
        repo.update("UPDATE feedback SET status=?,reply=?,handled_by_account_id=?,handled_at=?,updated_at=?,version=version+1 WHERE id=?",
                next,reply.isBlank()?row.get("reply"):reply,actor.accountId(),now(),now(),id);
        history(id,resolve?"RESOLVE":"PROCESS",actor.accountId(),reply.isBlank()?null:reply);
        audit.record(actor,resolve?"RESOLVE":"PROCESS","FEEDBACK",id,null,"SUCCESS");
        notify.publish(notify.studentAccount((String)row.get("studentId")),"FEEDBACK",resolve?"问题反馈已处理":"问题反馈处理中",
                "您的反馈有新的处理进度。","FEEDBACK",id,"FEEDBACK:"+id+":"+(input.version()+1));
        return adminDetail(id);
    }
    private void history(String id,String action,String actor,String reply){
        repo.update("INSERT INTO feedback_history(id,feedback_id,action,actor_account_id,reply,created_at) VALUES(?,?,?,?,?,?)",
                id(),id,action,actor,reply,now());
    }
}
