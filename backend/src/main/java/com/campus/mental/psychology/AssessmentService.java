package com.campus.mental.psychology;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import static com.campus.mental.psychology.PsychologyRepository.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@Service
public class AssessmentService {
    static final String SUMMARY = """
            SELECT id,student_id studentId,scale_id scaleId,scale_version_id scaleVersionId,scale_title scaleTitle,
              submitted_at submittedAt,score,min_score minScore,max_score maxScore,result_code resultCode,result_label resultLabel,(SELECT v.version_number FROM scale_version v WHERE v.id=assessment.scale_version_id) versionNumber
            """;
    private final PsychologyRepository repo;
    private final ScaleService scales;
    private final ScaleScoring scoring;

    public AssessmentService(PsychologyRepository repo,ScaleService scales,ScaleScoring scoring){
        this.repo=repo;this.scales=scales;this.scoring=scoring;
    }

    @Transactional
    public Map<String,Object> submit(AuthPrincipal actor,Submission input,String key){
        if(key==null||key.isBlank()||key.length()>128) throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请提供有效提交标识",null);
        repo.one("SELECT id FROM student WHERE id=? FOR UPDATE",actor.studentId());
        String hash=Secrets.sha256(repo.encode(List.of(input.scaleId(),input.scaleVersionId(),
                input.answers().stream().sorted(Comparator.comparing(Answer::questionId)).toList())));
        var prior=repo.optional("SELECT id,request_hash requestHash FROM assessment WHERE student_id=? AND request_key=?",actor.studentId(),key);
        if(prior.isPresent()) {
            if(!hash.equals(prior.get().get("requestHash"))) throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
            return report(actor.studentId(),(String)prior.get().get("id"));
        }
        var scale=scales.scale(input.scaleId(),true);
        if(!"PUBLISHED".equals(scale.get("status"))||!input.scaleVersionId().equals(scale.get("currentVersionId")))
            throw new BusinessException(ErrorCode.INVALID_STATE,"量表已更新或下架，请重新加载",null);
        var version=scales.version(input.scaleVersionId(),false);
        if(!"PUBLISHED".equals(version.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        var result=scoring.score((JsonNode)version.get("questions"),(JsonNode)version.get("scoringRule"),input.answers());
        String id=id();
        var timestamp=now();
        repo.update("""
                INSERT INTO assessment(id,student_id,scale_id,scale_version_id,scale_title,submitted_at,score,min_score,max_score,
                    result_code,result_label,interpretation,suggestion,dimension_scores,request_key,request_hash)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,id,actor.studentId(),input.scaleId(),input.scaleVersionId(),scale.get("title"),timestamp,result.value(),
                version.get("minScore"),version.get("maxScore"),result.band().path("resultCode").asText(),
                result.band().path("resultLabel").asText(),result.band().path("interpretation").asText(),
                result.band().path("suggestion").asText(),"[]",key,hash);
        for(Answer answer:input.answers()) repo.update("INSERT INTO assessment_answer(assessment_id,question_id,option_id) VALUES(?,?,?)",id,answer.questionId(),answer.optionId());
        repo.update("""
                INSERT INTO emotion_record(id,student_id,source,source_record_id,recorded_at,summary,created_at,updated_at)
                VALUES(?,?,'ASSESSMENT',?,?,?,?,?)
                """,id(),actor.studentId(),id,timestamp,scale.get("title")+" · "+result.band().path("resultLabel").asText(),timestamp,timestamp);
        return report(actor.studentId(),id);
    }

    public Map<String,Object> report(String student,String id){
        var row=repo.one(SUMMARY+",interpretation,suggestion,dimension_scores dimensionScores FROM assessment WHERE id=? AND student_id=?",id,student);
        var version=scales.version((String)row.get("scaleVersionId"),false);
        return Map.of("assessment",row,"answers",repo.list("SELECT question_id questionId,option_id optionId FROM assessment_answer WHERE assessment_id=?",id),
                "questions",scoring.publicQuestions((JsonNode)version.get("questions")));
    }

    public PageResult<Map<String,Object>> list(String student,boolean teacher,PageQuery page,String scaleId,String versionId,LocalDate from,LocalDate to){
        Filter filter=new Filter().add("student_id=?",student).optional("scale_id=?",scaleId).optional("scale_version_id=?",versionId);
        if(teacher) filter.add("EXISTS (SELECT 1 FROM emotion_record e WHERE e.source='ASSESSMENT' AND e.source_record_id=assessment.id AND e.student_id=assessment.student_id AND e.visibility='STUDENT_AND_TEACHER')");
        PsychologyDates.times(filter,"submitted_at",from,to);
        return repo.page(SUMMARY,"FROM assessment",filter,"submitted_at DESC,id DESC",page);
    }

    public Map<String,Object> recommendation(String student){
        var previous=repo.optional("SELECT s.category,a.id FROM assessment a JOIN scale s ON s.id=a.scale_id WHERE a.student_id=? ORDER BY a.submitted_at DESC LIMIT 1",student);
        PageQuery page=new PageQuery();page.setPageSize(1);
        var results=scales.list(false,page,previous.map(row->(String)row.get("category")).orElse(null),null,null).items();
        if(results.isEmpty())results=scales.list(false,page,null,null,null).items();
        if(results.isEmpty())return null;
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("scale",results.getFirst());result.put("ruleVersion","catalog-v1");
        result.put("reason","可根据自身需要选择已发布的量表");
        result.put("sourceAssessmentId",previous.map(row->row.get("id")).orElse(null));
        return result;
    }

    @Transactional(readOnly=true)
    public Map<String,Object> statistics(LocalDate from,LocalDate to,String scaleId,String versionId) {
        PsychologyDates.range(from,to);
        Filter f=PsychologyDates.times(new Filter().optional("scale_id=?",scaleId).optional("scale_version_id=?",versionId),"submitted_at",from,to);
        var rows=repo.list(SUMMARY+" FROM assessment"+f.sql(),f.args());
        var groups=rows.stream().collect(Collectors.groupingBy(row->(String)row.get("scaleVersionId"),TreeMap::new,Collectors.toList()));
        boolean suppressed=people(rows)<3 || groups.values().stream().anyMatch(group->people(group)<3);
        List<Map<String,Object>> resultGroups=new ArrayList<>();
        for(var entry:groups.entrySet()){
            var group=entry.getValue();
            var first=group.getFirst();
            Map<String,Object> result=new LinkedHashMap<>();
            boolean small=people(group)<3;
            var labels=group.stream().collect(Collectors.groupingBy(row->(String)row.get("resultLabel"),TreeMap::new,Collectors.toList()));
            boolean hideDistribution=small||labels.values().stream().anyMatch(label->people(label)<3);
            result.put("scaleId",first.get("scaleId"));result.put("scaleVersionId",entry.getKey());result.put("scaleTitle",first.get("scaleTitle"));
            result.put("participantCount",small?null:people(group));result.put("assessmentCount",small?null:group.size());
            result.put("suppressed",small);
            Map<String,Object> counts=new LinkedHashMap<>();
            if(!hideDistribution) labels.forEach((label,list)->counts.put(label,list.size()));
            result.put("resultCounts",hideDistribution?null:counts);
            resultGroups.add(result);
        }
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("participantCount",suppressed?null:people(rows));result.put("assessmentCount",suppressed?null:rows.size());
        result.put("suppressed",suppressed);result.put("groups",resultGroups);
        return result;
    }
    private long people(List<Map<String,Object>> rows){return rows.stream().map(row->row.get("studentId")).distinct().count();}
}
