package com.campus.mental.psychology;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import org.springframework.stereotype.Component;

import java.util.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@Component
public class ScaleScoring {
    public record Range(int min,int max) {}
    public record Score(int value,JsonNode band) {}

    public Range validate(JsonNode questions,JsonNode rule,boolean publishing) {
        if(!questions.isArray() || questions.size()>300 || !rule.isObject()
                || !"SUM_OPTION_SCORE".equals(rule.path("method").asText()) || !rule.path("bands").isArray())
            throw invalid("题库或评分规则格式无效");
        if(publishing && questions.isEmpty()) throw invalid("请至少配置一道题目");
        int min=0,max=0;
        Set<String> questionIds=new HashSet<>();
        for(JsonNode question:questions) {
            String qid=question.path("id").asText();
            if(qid.isBlank() || qid.length()>64 || !questionIds.add(qid)) throw invalid("题目编号无效或重复");
            if(publishing && question.path("text").asText().isBlank()) throw invalid("请填写完整题干");
            JsonNode options=question.path("options");
            if(!options.isArray() || options.size()>20 || publishing && options.size()<2) throw invalid("每道题至少需要两个有效选项");
            Set<String> optionIds=new HashSet<>();
            int low=Integer.MAX_VALUE,high=Integer.MIN_VALUE;
            for(JsonNode option:options) {
                String oid=option.path("id").asText();
                if(oid.isBlank() || oid.length()>64 || !optionIds.add(oid)) throw invalid("选项编号无效或重复");
                if(publishing && option.path("label").asText().isBlank()) throw invalid("请填写完整选项");
                JsonNode score=option.path("score");
                if(!score.isIntegralNumber() || !score.canConvertToInt() || Math.abs((long)score.asInt())>1000)
                    throw invalid("选项分值必须是有效整数");
                low=Math.min(low,score.asInt());high=Math.max(high,score.asInt());
            }
            if(!options.isEmpty()){min+=low;max+=high;}
        }
        if(publishing) {
            int last=min-1;
            Set<String> codes=new HashSet<>();
            for(JsonNode band:rule.path("bands")) {
                JsonNode upper=band.path("maxScore");
                String code=band.path("resultCode").asText();
                if(!upper.isIntegralNumber() || !upper.canConvertToInt() || upper.asInt()<=last || upper.asInt()>max
                        || code.isBlank() || code.length()>64 || !codes.add(code)
                        || band.path("resultLabel").asText().isBlank() || band.path("resultLabel").asText().length()>128
                        || band.path("interpretation").asText().isBlank())
                    throw invalid("结果区间的上限、编码、标签或解释无效");
                last=upper.asInt();
            }
            if(last!=max) throw invalid("评分区间必须覆盖全部分数");
            if(rule.hasNonNull("dimensions") && !rule.path("dimensions").isEmpty())
                throw invalid("当前版本尚未支持复杂维度计分");
        }
        return new Range(min,max);
    }

    public Score score(JsonNode questions,JsonNode rule,List<Answer> answers) {
        validate(questions,rule,true);
        Map<String,String> selected=new HashMap<>();
        for(Answer answer:answers) if(selected.putIfAbsent(answer.questionId(),answer.optionId())!=null) throw invalid("题目重复提交");
        if(selected.size()!=questions.size()) throw invalid("请完成全部题目");
        int total=0;
        for(JsonNode question:questions) {
            String optionId=selected.get(question.path("id").asText());
            if(optionId==null) throw invalid("存在遗漏题目");
            JsonNode option=null;
            for(JsonNode candidate:question.path("options")) if(optionId.equals(candidate.path("id").asText())) option=candidate;
            if(option==null) throw invalid("存在无效选项");
            total+=option.path("score").asInt();
        }
        for(JsonNode band:rule.path("bands")) if(total<=band.path("maxScore").asInt()) return new Score(total,band);
        throw invalid("评分区间不完整");
    }

    public ArrayNode publicQuestions(JsonNode questions) {
        ArrayNode rows=JsonNodeFactory.instance.arrayNode();
        for(JsonNode q:questions) {
            var row=rows.addObject();
            row.put("id",q.path("id").asText());row.put("text",q.path("text").asText());
            var options=row.putArray("options");
            for(JsonNode o:q.path("options")) {
                var option=options.addObject();option.put("id",o.path("id").asText());option.put("label",o.path("label").asText());
            }
        }
        return rows;
    }

    private static BusinessException invalid(String message){return new BusinessException(ErrorCode.INVALID_ARGUMENT,message,null);}
}
