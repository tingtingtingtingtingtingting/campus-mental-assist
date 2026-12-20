package com.campus.mental.psychology;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.*;
import static com.campus.mental.psychology.PsychologyRepository.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@Service
public class MoodService {
    private static final String SELECT="""
            SELECT id,student_id studentId,report_date reportDate,mood,stress_level stressLevel,sleep_status sleepStatus,
              note,status,created_at createdAt,updated_at updatedAt,version
            """;
    private static final Map<String,String> LABELS=Map.of("happy","开心","sad","难过","anxious","焦虑","angry","生气","confused","迷茫","peaceful","平静");
    private final PsychologyRepository repo;
    public MoodService(PsychologyRepository repo){this.repo=repo;}

    public Map<String,Object> get(String student,LocalDate date) {
        return repo.optional(SELECT+" FROM mood_report WHERE student_id=? AND report_date=?",student,date).orElse(null);
    }

    public PageResult<Map<String,Object>> list(String student,LocalDate from,LocalDate to,PageQuery page){
        if(from!=null&&to!=null)PsychologyDates.range(from,to);
        Filter filter=new Filter().add("student_id=?",student);
        if(from!=null)filter.add("report_date>=?",from);
        if(to!=null)filter.add("report_date<=?",to);
        return repo.page(SELECT,"FROM mood_report",filter,"report_date DESC,id DESC",page);
    }

    @Transactional
    public Map<String,Object> complete(AuthPrincipal actor,LocalDate date,MoodInput input){
        return save(actor,date,input.mood(),input.stressLevel(),input.sleepStatus(),input.note(),input.version(),true);
    }

    @Transactional
    public Map<String,Object> quick(AuthPrincipal actor,LocalDate date,MoodOnly input){
        return save(actor,date,input.mood(),null,null,null,input.version(),false);
    }

    private Map<String,Object> save(AuthPrincipal actor,LocalDate date,String mood,Integer stress,String sleep,String note,Long version,boolean complete){
        if(!PsychologyDates.today().equals(date))throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"仅可填写今日状态",null);
        String student=actor.studentId();
        repo.one("SELECT id FROM student WHERE id=? FOR UPDATE",student);
        var old=get(student,date);
        String id=old==null?id():(String)old.get("id");
        var timestamp=now();
        if(old==null){
            if(version!=null)throw new BusinessException(ErrorCode.VERSION_CONFLICT);
            repo.update("""
                    INSERT INTO mood_report(id,student_id,report_date,mood,stress_level,sleep_status,note,status,created_at,updated_at)
                    VALUES(?,?,?,?,?,?,?,?,?,?)
                    """,id,student,date,mood,stress,sleep,note,complete?"COMPLETE":"PARTIAL",timestamp,timestamp);
        }else{
            if(!complete){stress=(Integer)old.get("stressLevel");sleep=(String)old.get("sleepStatus");note=(String)old.get("note");}
            String state=complete?"COMPLETE":(String)old.get("status");
            if(Objects.equals(old.get("mood"),mood)&&Objects.equals(old.get("stressLevel"),stress)&&Objects.equals(old.get("sleepStatus"),sleep)
                    &&Objects.equals(old.get("note"),note)&&Objects.equals(old.get("status"),state)) return old;
            if(version==null)throw new BusinessException(ErrorCode.VERSION_CONFLICT);
            repo.versioned("UPDATE mood_report SET mood=?,stress_level=?,sleep_status=?,note=?,status=?,updated_at=?,version=version+1 WHERE id=? AND version=?",
                    mood,stress,sleep,note,state,timestamp,id,version);
        }
        var record=repo.optional("SELECT id,label FROM emotion_record WHERE student_id=? AND source='MOOD_REPORT' AND source_record_id=?",student,id);
        if(record.isEmpty()){
            repo.update("""
                    INSERT INTO emotion_record(id,student_id,source,source_record_id,recorded_at,label,summary,created_at,updated_at)
                    VALUES(?,?,'MOOD_REPORT',?,?,?,?,?,?)
                    """,id(),student,id,timestamp,LABELS.get(mood),"主动情绪填报",timestamp,timestamp);
        }else{
            repo.update("UPDATE emotion_record SET label=?,recorded_at=?,updated_at=?,version=version+1 WHERE id=?",
                    LABELS.get(mood),timestamp,timestamp,record.get().get("id"));
        }
        return get(student,date);
    }
}
