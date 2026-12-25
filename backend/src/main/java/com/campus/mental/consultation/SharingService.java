package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRepository.*;
import static com.campus.mental.consultation.ConsultationRequests.*;

@Service
public class SharingService {
    private static final String SUMMARY="SELECT id,student_id studentId,session_id sessionId,title,emotion_labels emotionLabels,message_count messageCount,created_at createdAt,version,model_name modelName";
    private final ConsultationRepository repo;
    private final AuditService audit;
    public SharingService(ConsultationRepository repo,AuditService audit){this.repo=repo;this.audit=audit;}

    public PageResult<Map<String,Object>> summaries(AuthPrincipal actor,PageQuery page){
        return repo.page(SUMMARY,"FROM ai_summary",new Filter().add("student_id=? AND deleted_at IS NULL",actor.studentId()),"created_at DESC,id DESC",page);
    }
    public Map<String,Object> summary(AuthPrincipal actor,String id){
        return repo.one(SUMMARY+",text FROM ai_summary WHERE id=? AND student_id=? AND deleted_at IS NULL",id,actor.studentId());
    }

    public void deleteSummary(AuthPrincipal actor, String id) {
        int changed = repo.update("""
                UPDATE ai_summary SET deleted_at=?, version=version+1
                WHERE id=? AND student_id=? AND deleted_at IS NULL
                """, now(), id, actor.studentId());
        if (changed == 0) throw new BusinessException(ErrorCode.NOT_FOUND);
    }
    public void freeze(AuthPrincipal actor,String booking,String teacher,SharedArtifacts input){
        List<String> ids=input==null||input.summaryIds()==null?List.of():input.summaryIds();
        if(new HashSet<>(ids).size()!=ids.size())throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        for(String summaryId:ids){
            var summary=repo.one(SUMMARY+",text FROM ai_summary WHERE id=? AND student_id=? AND deleted_at IS NULL FOR UPDATE",summaryId,actor.studentId());
            String artifact=id();
            repo.update("""
                    INSERT INTO shared_artifact(id,booking_id,summary_id,summary_version,title,text,summary_created_at,created_at)
                    VALUES(?,?,?,?,?,?,?,?)
                    """,artifact,booking,summaryId,summary.get("version"),summary.get("title"),summary.get("text"),
                    ts((java.time.Instant)summary.get("createdAt")),now());
            repo.update("""
                    INSERT INTO consent(id,student_id,recipient_teacher_id,booking_id,artifact_id,purpose,status,granted_at)
                    VALUES(?,?,?,?,?,'CONSULTATION_PREPARATION','ACTIVE',?)
                    """,id(),actor.studentId(),teacher,booking,artifact,now());
        }
    }
    public List<Map<String,Object>> artifacts(AuthPrincipal actor,String booking,boolean teacher){
        String scope=teacher?"c.recipient_teacher_id=?":"c.student_id=?";
        var rows=repo.list("""
                SELECT a.id,a.summary_id summaryId,a.summary_version summaryVersion,a.title,a.summary_created_at summaryCreatedAt,
                  a.created_at createdAt,c.id consentId,c.status consentStatus,c.version consentVersion,
                  CASE WHEN c.status='ACTIVE' OR ?=FALSE THEN a.text ELSE NULL END text
                FROM shared_artifact a JOIN consent c ON c.artifact_id=a.id WHERE a.booking_id=? AND
                """+scope+" ORDER BY a.created_at,a.id",teacher,booking,teacher?actor.teacherId():actor.studentId());
        if(teacher){
            for(var row:rows){
                if(!"ACTIVE".equals(row.get("consentStatus")))row.remove("text");
                else audit.record(actor,"READ_SHARED_SUMMARY","BOOKING",booking,(String)row.get("id"),"SUCCESS");
            }
        }
        return rows;
    }
    private static final String CONSENT_SELECT="""
            SELECT c.id,c.booking_id bookingId,c.artifact_id artifactId,a.summary_id summaryId,c.recipient_teacher_id recipientTeacherId,
               t.name recipientTeacherName,c.purpose,c.status,c.granted_at grantedAt,c.revoked_at revokedAt,c.version
            """;
    private static final String CONSENT_FROM="FROM consent c JOIN shared_artifact a ON a.id=c.artifact_id JOIN teacher t ON t.id=c.recipient_teacher_id";
    public PageResult<Map<String,Object>> consents(AuthPrincipal actor,String booking,PageQuery page){
        return repo.page(CONSENT_SELECT,CONSENT_FROM,new Filter().add("c.student_id=?",actor.studentId()).optional("c.booking_id=?",booking),"c.granted_at DESC,c.id DESC",page);
    }
    @Transactional
    public Map<String,Object> revoke(AuthPrincipal actor,String id,Action input){
        var row=repo.one(CONSENT_SELECT+" "+CONSENT_FROM+" WHERE c.id=? AND c.student_id=? FOR UPDATE",id,actor.studentId());
        if("REVOKED".equals(row.get("status")))return row;
        version(row,input.version());
        repo.update("UPDATE consent SET status='REVOKED',revoked_at=?,version=version+1 WHERE id=?",now(),id);
        audit.record(actor,"REVOKE_CONSENT","BOOKING",(String)row.get("bookingId"),id,"SUCCESS");
        return repo.one(CONSENT_SELECT+" "+CONSENT_FROM+" WHERE c.id=?",id);
    }
}
