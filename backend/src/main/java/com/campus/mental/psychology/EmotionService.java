package com.campus.mental.psychology;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.common.time.BusinessTime;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.stream.Collectors;
import static com.campus.mental.psychology.PsychologyRepository.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@Service
public class EmotionService {
    private static final List<String> SOURCES=List.of("AI_CHAT","TREE_POST","MOOD_REPORT","ASSESSMENT");
    private static final String SELECT="""
            SELECT id,student_id studentId,source,source_record_id sourceRecordId,recorded_at recordedAt,label,intensity,modality,
              model_version modelVersion,mapping_version mappingVersion,visibility,summary,version
            """;
    private static final String STUDENT_FROM="""
            FROM student s JOIN account a ON a.id=s.account_id
            LEFT JOIN student_assignment sa ON sa.student_id=s.id AND sa.ended_at IS NULL
            LEFT JOIN teacher t ON t.id=sa.teacher_id
            """;
    private static final String STUDENT_SELECT="SELECT s.id studentId,s.name,s.student_number studentNumber,s.college,s.grade,t.id assignedTeacherId,t.name assignedTeacherName";
    private final PsychologyRepository repo;
    private final AuditService audit;

    public EmotionService(PsychologyRepository repo,AuditService audit){this.repo=repo;this.audit=audit;}

    public void requireStudent(String id){repo.one("SELECT s.id FROM student s JOIN account a ON a.id=s.account_id WHERE s.id=? AND a.status='ACTIVE'",id);}

    private List<String> sources(List<String> requested){
        if(requested==null||requested.isEmpty())return SOURCES;
        if(requested.equals(List.of("NONE")))return List.of();
        if(!SOURCES.containsAll(requested))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return SOURCES.stream().filter(requested::contains).toList();
    }

    private Filter filter(String student,boolean staff,LocalDate from,LocalDate to,List<String> requested){
        Filter f=PsychologyDates.times(new Filter().add("student_id=?",student),"recorded_at",from,to);
        if(staff)f.add("visibility='STUDENT_AND_TEACHER'");
        List<String> selected=sources(requested);
        if(selected.isEmpty())f.add("1=0");
        else f.add("source IN ("+String.join(",",Collections.nCopies(selected.size(),"?"))+")",selected.toArray());
        return f;
    }

    private void attachAssessments(List<Map<String,Object>> rows){
        for(var row:rows) if("ASSESSMENT".equals(row.get("source"))) {
            repo.optional(AssessmentService.SUMMARY+" FROM assessment WHERE id=? AND student_id=?",
                    row.get("sourceRecordId"),row.get("studentId")).ifPresent(item->row.put("assessment",item));
        }
    }

    public PageResult<Map<String,Object>> records(String student,boolean staff,LocalDate from,LocalDate to,List<String> requested,PageQuery page){
        if(staff)requireStudent(student);
        var result=repo.page(SELECT,"FROM emotion_record",filter(student,staff,from,to,requested),"recorded_at DESC,id DESC",page);
        attachAssessments(result.items());
        return result;
    }

    private List<Map<String,Object>> all(String student,boolean staff,LocalDate from,LocalDate to,List<String> requested){
        Filter f=filter(student,staff,from,to,requested);
        var rows=repo.list(SELECT+" FROM emotion_record"+f.sql()+" ORDER BY recorded_at,id",f.args());
        attachAssessments(rows);
        return rows;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> trend(String id,boolean staff,LocalDate from,LocalDate to,List<String> requested){
        if(staff)requireStudent(id);
        PsychologyDates.range(from,to);
        var rows=all(id,staff,from,to,requested);
        var days=days(from,to,rows);
        var labels=counts(rows,"label");
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("from",from);result.put("to",to);result.put("sources",sources(requested));
        result.put("generatedAt",Instant.now());result.put("snapshotHash",Secrets.sha256(repo.encode(List.of(id,from,to,sources(requested),rows))));
        result.put("recordCount",rows.size());result.put("observedDays",days.stream().filter(d->((Number)d.get("recordCount")).intValue()>0).count());
        result.put("mainLabel",labels.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null));
        result.put("labelCounts",labels);result.put("sourceCounts",counts(rows,"source"));result.put("days",days);
        result.put("assessmentCount",rows.stream().filter(r->"ASSESSMENT".equals(r.get("source"))).count());
        result.put("measurements",measurements(rows));
        return result;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> calendar(String id,boolean staff,YearMonth month,List<String> requested){
        if(staff)requireStudent(id);
        if(month.isAfter(YearMonth.from(PsychologyDates.today())))throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        LocalDate start=month.atDay(1).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate end=month.atEndOfMonth().with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        LocalDate actualEnd=end.isAfter(PsychologyDates.today())?PsychologyDates.today():end;
        var rows=all(id,staff,start,actualEnd,requested);
        return Map.of("month",month.toString(),"from",start,"to",end,"sources",sources(requested),"days",days(start,end,rows));
    }

    private List<Map<String,Object>> days(LocalDate start,LocalDate end,List<Map<String,Object>> rows){
        var grouped=rows.stream().collect(Collectors.groupingBy(row->BusinessTime.businessDate((Instant)row.get("recordedAt"))));
        List<Map<String,Object>> days=new ArrayList<>();
        for(LocalDate date=start;!date.isAfter(end);date=date.plusDays(1)){
            var daily=grouped.getOrDefault(date,List.of());
            Map<String,Object> day=new LinkedHashMap<>();
            day.put("date",date);day.put("recordCount",daily.size());day.put("sourceCounts",counts(daily,"source"));day.put("labelCounts",counts(daily,"label"));
            var comparable=daily.stream().filter(row->row.get("intensity")!=null&&row.get("mappingVersion")!=null).toList();
            boolean sameVersion=!comparable.isEmpty()&&comparable.stream().map(r->r.get("mappingVersion")).distinct().count()==1;
            day.put("comparableCount",comparable.size());day.put("level",sameVersion?comparable.stream().mapToDouble(row->((Number)row.get("intensity")).doubleValue()).average().orElseThrow():null);
            day.put("mappingVersion",sameVersion?comparable.getFirst().get("mappingVersion"):null);days.add(day);
        }
        return days;
    }

    private Map<String,Long> counts(List<Map<String,Object>> rows,String field){
        return rows.stream().filter(row->row.get(field)!=null).collect(Collectors.groupingBy(row->row.get(field).toString(),TreeMap::new,Collectors.counting()));
    }

    @SuppressWarnings("unchecked")
    private List<Map<String,Object>> measurements(List<Map<String,Object>> rows){
        Map<String,List<Map<String,Object>>> groups=new LinkedHashMap<>();
        for(var row:rows) if(row.get("assessment") instanceof Map<?,?> raw&&raw.get("scaleVersionId")!=null)
            groups.computeIfAbsent(raw.get("scaleVersionId").toString(),k->new ArrayList<>()).add((Map<String,Object>)raw);
        List<Map<String,Object>> result=new ArrayList<>();
        for(var group:groups.values()){
            var first=group.getFirst();
            List<Map<String,Object>> records=new ArrayList<>();
            for(var a:group)records.add(Map.of("id",a.get("id"),"date",BusinessTime.businessDate((Instant)a.get("submittedAt")),
                    "submittedAt",a.get("submittedAt"),"score",a.get("score"),"resultLabel",a.get("resultLabel")));
            result.add(Map.of("scaleId",first.get("scaleId"),"scaleVersionId",first.get("scaleVersionId"),"scaleTitle",first.get("scaleTitle"),
                    "minScore",first.get("minScore"),"maxScore",first.get("maxScore"),"versionNumber",first.get("versionNumber"),"records",records));
        }
        return result;
    }

    public Map<String,Object> overview(){
        LocalDate today=PsychologyDates.today(),from=today.minusDays(6);
        long total=repo.count("SELECT COUNT(*) FROM student s JOIN account a ON a.id=s.account_id WHERE a.status='ACTIVE'");
        long recent=repo.count("""
                SELECT COUNT(DISTINCT e.student_id) FROM emotion_record e JOIN student s ON e.student_id=s.id JOIN account a ON a.id=s.account_id
                WHERE a.status='ACTIVE' AND e.visibility='STUDENT_AND_TEACHER' AND e.recorded_at>=? AND e.recorded_at<?
                """,java.sql.Timestamp.from(BusinessTime.startOfDay(from)),java.sql.Timestamp.from(BusinessTime.endExclusive(today)));
        long assessed=repo.count("""
                SELECT COUNT(DISTINCT e.student_id) FROM emotion_record e JOIN student s ON e.student_id=s.id JOIN account a ON a.id=s.account_id
                WHERE a.status='ACTIVE' AND e.visibility='STUDENT_AND_TEACHER' AND e.source='ASSESSMENT'
                """);
        return Map.of("studentCount",total,"from",from,"to",today,"withRecentRecords",recent,"withoutRecentRecords",total-recent,"withAssessments",assessed,
                "colleges",repo.list("SELECT DISTINCT s.college FROM student s JOIN account a ON a.id=s.account_id WHERE a.status='ACTIVE' ORDER BY s.college").stream().map(x->x.get("college")).toList(),
                "assignedTeachers",repo.list("SELECT DISTINCT t.id,t.name FROM teacher t JOIN student_assignment sa ON sa.teacher_id=t.id AND sa.ended_at IS NULL ORDER BY t.name"));
    }

    public PageResult<Map<String,Object>> students(AuthPrincipal actor,PageQuery page,String keyword,String college,String teacher,LocalDate from,LocalDate to,List<String> requested){
        LocalDate today=PsychologyDates.today();
        from=from==null?today.minusDays(6):from;to=to==null?today:to;
        PsychologyDates.range(from,to);
        Filter f=new Filter().add("a.status='ACTIVE'").optional("s.college=?",college).optional("t.id=?",teacher);
        if(keyword!=null&&!keyword.isBlank())f.add("(s.name LIKE ? OR s.student_number LIKE ?)","%"+keyword+"%","%"+keyword+"%");
        var result=repo.page(STUDENT_SELECT,STUDENT_FROM,f,"s.student_number,s.id",page);
        for(var row:result.items())decorateProfile(actor,row,from,to,requested);
        return result;
    }

    public Map<String,Object> profile(AuthPrincipal actor,String student){
        var row=repo.one(STUDENT_SELECT+" "+STUDENT_FROM+" WHERE s.id=? AND a.status='ACTIVE'",student);
        decorateProfile(actor,row,PsychologyDates.today().minusDays(6),PsychologyDates.today(),null);
        return row;
    }

    private void decorateProfile(AuthPrincipal actor,Map<String,Object> row,LocalDate from,LocalDate to,List<String> requested){
        String id=(String)row.get("studentId");
        var rows=all(id,true,from,to,requested);
        var latest=repo.optional(SELECT+" FROM emotion_record WHERE student_id=? AND visibility='STUDENT_AND_TEACHER' ORDER BY recorded_at DESC,id DESC LIMIT 1",id);
        Object teacherId=row.remove("assignedTeacherId"),teacherName=row.remove("assignedTeacherName");
        row.put("assignedTeacher",teacherId==null?null:Map.of("id",teacherId,"name",teacherName));
        row.put("archiveAccessible",Objects.equals(actor.teacherId(),teacherId)
                || repo.count("SELECT COUNT(*) FROM booking WHERE teacher_id=? AND student_id=?",actor.teacherId(),id)>0
                || repo.count("SELECT COUNT(*) FROM emergency_request WHERE handler_teacher_id=? AND student_id=? AND status='CLOSED'",actor.teacherId(),id)>0);
        row.put("lastRecordedAt",latest.map(r->r.get("recordedAt")).orElse(null));row.put("recordCount",rows.size());
        row.put("observedDays",rows.stream().map(r->BusinessTime.businessDate((Instant)r.get("recordedAt"))).distinct().count());
        row.put("sourceCounts",counts(rows,"source"));
        row.put("mainLabel",counts(rows,"label").entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(null));
    }

    public PageResult<Map<String,Object>> observations(AuthPrincipal actor,String student,PageQuery page){
        requireStudent(student);
        return repo.page("SELECT o.id,o.student_id studentId,o.teacher_id teacherId,o.text,o.created_at createdAt,t.name author",
                "FROM teacher_observation o JOIN teacher t ON t.id=o.teacher_id",new Filter().add("o.student_id=? AND o.teacher_id=?",student,actor.teacherId()),"o.created_at DESC,o.id DESC",page);
    }

    @Transactional
    public Map<String,Object> observe(AuthPrincipal actor,String student,Observation input){
        requireStudent(student);
        String id=id();
        repo.update("INSERT INTO teacher_observation(id,student_id,teacher_id,text,created_at) VALUES(?,?,?,?,?)",
                id,student,actor.teacherId(),input.text(),now());
        audit.record(actor,"OBSERVE","STUDENT",student,"人工情绪观察","SUCCESS");
        return repo.one("SELECT o.id,o.student_id studentId,o.teacher_id teacherId,o.text,o.created_at createdAt,t.name author FROM teacher_observation o JOIN teacher t ON t.id=o.teacher_id WHERE o.id=?",id);
    }
}
