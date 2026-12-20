package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;

@Service
public class ArchiveService {
    static final String NOTE_SELECT="""
            SELECT id,booking_id bookingId,student_id studentId,teacher_id teacherId,consulted_at consultedAt,
              topic_category topicCategory,content,recommendation,created_at createdAt,updated_at updatedAt,version
            """;
    private static final String STUDENT_SELECT="""
            SELECT s.id studentId,s.name,s.student_number studentNumber,s.college,s.grade,t.id teacherId,t.name teacherName,
                (SELECT MAX(n.consulted_at) FROM consultation_note n WHERE n.student_id=s.id AND n.teacher_id=t.id) lastConsultedAt,
                (SELECT b.status FROM booking b WHERE b.student_id=s.id AND b.teacher_id=t.id ORDER BY b.created_at DESC,b.id DESC LIMIT 1) latestBookingStatus,
                (SELECT c.id FROM follow_up_case c WHERE c.student_id=s.id AND c.teacher_id=t.id AND c.status='OPEN') activeCaseId
            """;
    private static final String STUDENT_FROM="FROM student s CROSS JOIN teacher t";
    private final ConsultationRepository repo;
    private final FollowUpService followups;
    private final BookingService bookings;
    private final AuditService audit;
    public ArchiveService(ConsultationRepository repo,FollowUpService followups,BookingService bookings,AuditService audit){
        this.repo=repo;this.followups=followups;this.bookings=bookings;this.audit=audit;
    }
    private Filter scope(AuthPrincipal actor){
        return new Filter().add("t.id=?",actor.teacherId()).add("""
                (EXISTS(SELECT 1 FROM student_assignment a WHERE a.student_id=s.id AND a.teacher_id=t.id AND a.ended_at IS NULL)
                 OR EXISTS(SELECT 1 FROM booking b WHERE b.student_id=s.id AND b.teacher_id=t.id)
                 OR EXISTS(SELECT 1 FROM emergency_request e WHERE e.student_id=s.id AND e.handler_teacher_id=t.id AND e.status='CLOSED'))
                """);
    }
    public PageResult<Map<String,Object>> students(AuthPrincipal actor,String keyword,String college,PageQuery page){
        Filter filter=scope(actor).optional("s.college=?",college);
        if(keyword!=null&&!keyword.isBlank())filter.add("(s.name LIKE ? OR s.student_number LIKE ?)","%"+keyword+"%","%"+keyword+"%");
        var result=repo.page(STUDENT_SELECT,STUDENT_FROM,filter,"s.student_number,s.id",page);
        result.items().forEach(this::decorate);
        return result;
    }
    private void decorate(Map<String,Object> row){row.put("followUpStatus",row.get("activeCaseId")==null?null:"OPEN");}
    public Map<String,Object> student(AuthPrincipal actor,String id){
        Filter filter=scope(actor).add("s.id=?",id);
        var row=repo.one(STUDENT_SELECT+" "+STUDENT_FROM+filter.sql(),filter.values());decorate(row);return row;
    }
    @Transactional
    public Map<String,Object> archive(AuthPrincipal actor,String id){
        var student=student(actor,id);PageQuery page=new PageQuery();
        audit.record(actor,"READ_ARCHIVE","STUDENT",id,"咨询档案","SUCCESS");
        return Map.of("student",student,"bookings",bookings.list(actor,true,null,id,null,null,null,page),
                "consultationNotes",notes(actor,id,page),"cases",followups.cases(actor,id,null,page),
                "followups",followups.tasks(actor,null,id,null,null,null,page));
    }
    public PageResult<Map<String,Object>> notes(AuthPrincipal actor,String student,PageQuery page){
        followups.requireRelation(actor.teacherId(),student);
        return repo.page(NOTE_SELECT,"FROM consultation_note",new Filter().add("teacher_id=? AND student_id=?",actor.teacherId(),student),"consulted_at DESC,id DESC",page);
    }
    @Transactional
    public Map<String,Object> patchNote(AuthPrincipal actor,String id,JsonNode patch){
        var row=repo.one(NOTE_SELECT+" FROM consultation_note WHERE id=? AND teacher_id=? FOR UPDATE",id,actor.teacherId());
        if(!patch.isObject()||!patch.path("version").isIntegralNumber())throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        version(row,patch.path("version").asLong());
        String reason=patch.path("reason").asText();
        if(reason.isBlank()||reason.length()>500)throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写修改原因",null);
        String content=field(patch,row,"content",10000,true);
        repo.update("UPDATE consultation_note SET topic_category=?,content=?,recommendation=?,updated_at=?,version=version+1 WHERE id=?",
                field(patch,row,"topicCategory",128,false),content,field(patch,row,"recommendation",5000,false),now(),id);
        audit.record(actor,"EDIT_NOTE","CONSULTATION_NOTE",id,reason,"SUCCESS");
        return repo.one(NOTE_SELECT+" FROM consultation_note WHERE id=? AND teacher_id=?",id,actor.teacherId());
    }
    private String field(JsonNode patch,Map<String,Object> row,String field,int length,boolean required){
        JsonNode value=patch.get(field);
        if(value!=null&&!value.isNull()&&!value.isTextual())throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        String text=value==null?(String)row.get(field):value.isNull()?null:value.asText().trim();
        if(required&&(text==null||text.isBlank())||text!=null&&text.length()>length)throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return text;
    }
}
