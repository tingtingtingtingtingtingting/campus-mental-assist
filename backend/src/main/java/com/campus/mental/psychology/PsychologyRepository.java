package com.campus.mental.psychology;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@Repository
public class PsychologyRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public PsychologyRepository(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public List<Map<String,Object>> list(String sql,Object... args) {
        return jdbc.queryForList(sql,args).stream().map(this::normalize).toList();
    }

    public Map<String,Object> one(String sql,Object... args) {
        return optional(sql,args).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    public Optional<Map<String,Object>> optional(String sql,Object... args) {
        return list(sql,args).stream().findFirst();
    }

    public long count(String sql,Object... args) {
        return jdbc.queryForObject(sql,Long.class,args);
    }

    public int update(String sql,Object... args) { return jdbc.update(sql,args); }

    public void versioned(String sql,Object... args) {
        if(update(sql,args)!=1) throw new BusinessException(ErrorCode.VERSION_CONFLICT);
    }

    public PageResult<Map<String,Object>> page(String select,String from,Filter filter,String order,PageQuery page) {
        String source=from+filter.sql();
        long total=count("SELECT COUNT(*) "+source,filter.args.toArray());
        List<Object> args=new ArrayList<>(filter.args);
        args.add(page.getPageSize());
        args.add((page.getPage()-1)*page.getPageSize());
        return new PageResult<>(list(select+" "+source+" ORDER BY "+order+" LIMIT ? OFFSET ?",args.toArray()),
                page.getPage(),page.getPageSize(),total);
    }

    public String encode(Object data) {
        try { return json.writeValueAsString(data); }
        catch(Exception exception) { throw new BusinessException(ErrorCode.INVALID_ARGUMENT); }
    }

    public JsonNode node(Object data) {
        return json.valueToTree(data);
    }

    private Map<String,Object> normalize(Map<String,Object> source) {
        Map<String,Object> row=new LinkedHashMap<>(source);
        row.replaceAll((key,value)->value instanceof Timestamp ts?ts.toInstant():value instanceof java.sql.Date date?date.toLocalDate():value instanceof java.time.LocalDateTime dateTime?dateTime.toInstant(java.time.ZoneOffset.UTC):value);
        for(String field:List.of("questions","scoringRule","dimensionScores")) {
            Object value=row.get(field);
            if(value==null) continue;
            try {
                String text=value instanceof byte[] bytes?new String(bytes,java.nio.charset.StandardCharsets.UTF_8):value.toString();
                JsonNode node=json.readTree(text);
                if(node.isTextual()) node=json.readTree(node.asText());
                row.put(field,node);
            } catch(Exception exception) { throw new IllegalStateException("Invalid stored assessment JSON",exception); }
        }
        return row;
    }

    public static String id(){return UUID.randomUUID().toString();}
    public static Timestamp now(){return Timestamp.from(Instant.now());}
    public static class Filter {
        private final List<String> clauses=new ArrayList<>();
        private final List<Object> args=new ArrayList<>();
        public Filter add(String clause,Object... values){
            clauses.add(clause);Collections.addAll(args,values);return this;
        }
        public Filter optional(String clause,String value){
            if(value!=null&&!value.isBlank()) add(clause,value);
            return this;
        }
        public String sql(){return clauses.isEmpty()?"":" WHERE "+String.join(" AND ",clauses);}
        public Object[] args(){return args.toArray();}
    }
}
