package com.campus.mental.psychology;

import com.campus.mental.common.api.*;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.*;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.campus.mental.psychology.PsychologyRepository.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@Service
public class ScaleService {
    private static final String SELECT = """
            SELECT id,code,title,category,description,time_estimate timeEstimate,icon,color,status,
              current_version_id currentVersionId,question_count questionCount,version FROM scale
            """;
    private static final String VERSION = """
            SELECT id,scale_id scaleId,version_number versionNumber,status,min_score minScore,max_score maxScore,
              questions,scoring_rule scoringRule,review_reference reviewReference,published_at publishedAt,version FROM scale_version
            """;
    private final PsychologyRepository repo;
    private final ScaleScoring scoring;
    private final AuditService audit;

    public ScaleService(PsychologyRepository repo,ScaleScoring scoring,AuditService audit){
        this.repo=repo;this.scoring=scoring;this.audit=audit;
    }

    public PageResult<Map<String,Object>> list(boolean admin,PageQuery page,String category,String status,String keyword){
        Filter filter=new Filter().optional("category=?",category);
        if(admin) filter.optional("status=?",status);
        else filter.add("status='PUBLISHED' AND current_version_id IS NOT NULL");
        if(keyword!=null&&!keyword.isBlank()){
            String pattern="%"+keyword+"%";
            filter.add("(title LIKE ? OR code LIKE ? OR description LIKE ? OR category LIKE ?)",
                    pattern, pattern, pattern, pattern);
        }
        return repo.page(SELECT.substring(0,SELECT.lastIndexOf("FROM scale")),"FROM scale",filter,"title,id",page);
    }

    public Map<String,Object> scale(String id,boolean lock){return repo.one(SELECT+" WHERE id=?"+(lock?" FOR UPDATE":""),id);}
    public Map<String,Object> version(String id,boolean lock){return repo.one(VERSION+" WHERE id=?"+(lock?" FOR UPDATE":""),id);}

    public Map<String,Object> adminDetail(String id){
        var row=scale(id,false);
        row.put("versions",repo.list(VERSION+" WHERE scale_id=? ORDER BY version_number DESC",id));
        return row;
    }

    public Map<String,Object> publishedDetail(String id){
        var scale=scale(id,false);
        if(!"PUBLISHED".equals(scale.get("status"))||scale.get("currentVersionId")==null)
            throw new BusinessException(ErrorCode.NOT_FOUND);
        var version=version((String)scale.get("currentVersionId"),false);
        if(!"PUBLISHED".equals(version.get("status"))) throw new BusinessException(ErrorCode.NOT_FOUND);
        return Map.of("scale",scale,"scaleVersionId",version.get("id"),"versionNumber",version.get("versionNumber"),
                "questions",scoring.publicQuestions((JsonNode)version.get("questions")));
    }

    @Transactional
    public Map<String,Object> create(AuthPrincipal actor,ScaleInput input){
        if(repo.count("SELECT COUNT(*) FROM scale WHERE code=?",input.code())>0) throw new BusinessException(ErrorCode.DUPLICATE_RECORD);
        String id=id();
        repo.update("INSERT INTO scale(id,code,title,category,description,time_estimate,icon,color) VALUES(?,?,?,?,?,?,?,?)",
                id,input.code(),input.title(),input.category(),input.description(),input.timeEstimate(),input.icon(),input.color());
        audit.record(actor,"CREATE","SCALE",id,null,"SUCCESS");
        return scale(id,false);
    }

    @Transactional
    public Map<String,Object> patch(AuthPrincipal actor,String id,JsonNode input){
        var current=scale(id,true);
        long version=requireVersion(input);
        String title=field(input,current,"title",200,true);
        String category=field(input,current,"category",64,true);
        String description=field(input,current,"description",2000,false);
        repo.versioned("""
                UPDATE scale SET title=?,category=?,description=?,time_estimate=?,icon=?,color=?,version=version+1
                WHERE id=? AND version=?
                """,title,category,description,field(input,current,"timeEstimate",64,false),field(input,current,"icon",32,false),
                field(input,current,"color",32,false),id,version);
        audit.record(actor,"UPDATE","SCALE",id,null,"SUCCESS");
        return scale(id,false);
    }

    private static long requireVersion(JsonNode input){
        if(!input.isObject()||!input.path("version").isIntegralNumber()||input.path("version").asLong()<1)
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return input.path("version").asLong();
    }
    private static String field(JsonNode patch,Map<String,Object> current,String key,int max,boolean required) {
        JsonNode value=patch.get(key);
        if(value!=null&&!value.isNull()&&!value.isTextual()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        String text=value==null?(String)current.get(key):value.isNull()?null:value.asText().trim();
        if(required&&(text==null||text.isBlank())||text!=null&&text.length()>max) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        return "description".equals(key)&&text==null?"":text;
    }

    @Transactional
    public Map<String,Object> createVersion(AuthPrincipal actor,String scaleId,VersionAction input){
        var scale=scale(scaleId,true);
        if(((Number)scale.get("version")).longValue()!=input.version()) throw new BusinessException(ErrorCode.VERSION_CONFLICT);
        var old=repo.list(VERSION+" WHERE scale_id=? ORDER BY version_number DESC",scaleId);
        for(var row:old) if("DRAFT".equals(row.get("status"))) return row;
        var previous=old.isEmpty()?null:old.getFirst();
        String id=id();
        int number=previous==null?1:((Number)previous.get("versionNumber")).intValue()+1;
        String questions=previous==null?"[]":repo.encode(previous.get("questions"));
        String rule=previous==null?"{\"method\":\"SUM_OPTION_SCORE\",\"bands\":[]}":repo.encode(previous.get("scoringRule"));
        repo.update("INSERT INTO scale_version(id,scale_id,version_number,min_score,max_score,questions,scoring_rule) VALUES(?,?,?,?,?,?,?)",
                id,scaleId,number,previous==null?0:previous.get("minScore"),previous==null?0:previous.get("maxScore"),questions,rule);
        audit.record(actor,"CREATE_VERSION","SCALE",scaleId,id,"SUCCESS");
        return version(id,false);
    }

    @Transactional
    public Map<String,Object> saveVersion(AuthPrincipal actor,String id,VersionInput input){
        var version=version(id,true);
        if(!"DRAFT".equals(version.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        var range=scoring.validate(input.questions(),input.scoringRule(),false);
        repo.versioned("""
                UPDATE scale_version SET questions=?,scoring_rule=?,min_score=?,max_score=?,review_reference=?,version=version+1
                WHERE id=? AND version=? AND status='DRAFT'
                """,repo.encode(input.questions()),repo.encode(input.scoringRule()),range.min(),range.max(),input.reviewReference(),id,input.version());
        audit.record(actor,"SAVE_VERSION","SCALE",(String)version.get("scaleId"),id,"SUCCESS");
        return version(id,false);
    }

    @Transactional
    public Map<String,Object> publish(AuthPrincipal actor,String id,VersionAction input){
        String scaleId=(String)version(id,false).get("scaleId");
        var scale=scale(scaleId,true);
        var version=version(id,true);
        if(!"DRAFT".equals(version.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        if(input.reviewReference()==null||input.reviewReference().isBlank()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写量表出处及专业审核依据",null);
        JsonNode questions=(JsonNode)version.get("questions");
        var range=scoring.validate(questions,(JsonNode)version.get("scoringRule"),true);
        if(scale.get("currentVersionId")!=null)
            repo.update("UPDATE scale_version SET status='RETIRED',version=version+1 WHERE id=? AND status='PUBLISHED'",scale.get("currentVersionId"));
        repo.versioned("""
                UPDATE scale_version SET status='PUBLISHED',review_reference=?,min_score=?,max_score=?,published_at=?,version=version+1
                WHERE id=? AND version=? AND status='DRAFT'
                """,input.reviewReference().trim(),range.min(),range.max(),now(),id,input.version());
        repo.update("UPDATE scale SET status='PUBLISHED',current_version_id=?,question_count=?,version=version+1 WHERE id=?",
                id,questions.size(),scaleId);
        audit.record(actor,"PUBLISH_VERSION","SCALE",scaleId,id,"SUCCESS");
        return version(id,false);
    }

    @Transactional
    public Map<String,Object> availability(AuthPrincipal actor,String id,VersionAction input,boolean online){
        var scale=scale(id,true);
        if(scale.get("currentVersionId")==null || !"PUBLISHED".equals(version((String)scale.get("currentVersionId"),false).get("status"))
                || !(online?"OFFLINE":"PUBLISHED").equals(scale.get("status"))) throw new BusinessException(ErrorCode.INVALID_STATE);
        if(!online&&(input.reason()==null||input.reason().isBlank())) throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写下架原因",null);
        repo.versioned("UPDATE scale SET status=?,version=version+1 WHERE id=? AND version=?",
                online?"PUBLISHED":"OFFLINE",id,input.version());
        audit.record(actor,online?"ONLINE":"OFFLINE","SCALE",id,input.reason(),"SUCCESS");
        return scale(id,false);
    }

    public PageResult<Map<String,Object>> logs(String id,PageQuery page){
        scale(id,false);
        return repo.page("SELECT l.id,l.action,l.purpose reason,l.created_at createdAt,a.account actor",
                "FROM audit_log l LEFT JOIN account a ON l.actor_account_id=a.id",
                new Filter().add("l.target_type='SCALE' AND l.target_id=?",id),"l.created_at DESC,l.id DESC",page);
    }
}
