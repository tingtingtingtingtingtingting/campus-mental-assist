package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.util.LinkedCaseInsensitiveMap;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;

@Repository
public class ConsultationRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public ConsultationRepository(JdbcTemplate jdbc,ObjectMapper json){this.jdbc=jdbc;this.json=json;}

    // Scheduling writes serialize on a stable row, including an otherwise empty schedule.
    public void lockSchedule(){one("SELECT id FROM consultation_guard WHERE id=1 FOR UPDATE");}
    public List<Map<String,Object>> list(String sql,Object... args){return jdbc.queryForList(sql,args).stream().map(this::normalize).toList();}
    public Optional<Map<String,Object>> optional(String sql,Object... args){return list(sql,args).stream().findFirst();}
    public Map<String,Object> one(String sql,Object... args){return optional(sql,args).orElseThrow(()->new BusinessException(ErrorCode.NOT_FOUND));}
    public int update(String sql,Object... args){return jdbc.update(sql,args);}
    public long count(String sql,Object... args){return jdbc.queryForObject(sql,Long.class,args);}
    public void versioned(String sql,Object... args){if(update(sql,args)!=1)throw new BusinessException(ErrorCode.VERSION_CONFLICT);}
    public PageResult<Map<String,Object>> page(String select,String from,Filter filter,String order,PageQuery page){
        String source=from+filter.sql();
        long total=count("SELECT COUNT(*) "+source,filter.values());
        List<Object> args=new ArrayList<>(Arrays.asList(filter.values()));
        args.add(page.getPageSize());args.add((page.getPage()-1)*page.getPageSize());
        return new PageResult<>(list(select+" "+source+" ORDER BY "+order+" LIMIT ? OFFSET ?",args.toArray()),page.getPage(),page.getPageSize(),total);
    }
    public String encode(Object value){try{return json.writeValueAsString(value);}catch(Exception ex){throw new BusinessException(ErrorCode.INVALID_ARGUMENT);}}
    private Map<String,Object> normalize(Map<String,Object> input){
        // JDBC drivers may normalize unquoted column aliases differently.
        Map<String,Object> row=new LinkedCaseInsensitiveMap<>(input.size(), Locale.ROOT);
        row.putAll(input);
        row.replaceAll((key,value)->value instanceof Timestamp ts?ts.toInstant():value instanceof LocalDateTime date?date.toInstant(ZoneOffset.UTC):value);
        for(String field:List.of("specialties","emotionLabels","agentCards","agentAnswer")){
            Object value=row.get(field);
            if(value==null)continue;
            try{
                String text=value instanceof byte[] bytes?new String(bytes,java.nio.charset.StandardCharsets.UTF_8):value.toString();
                var node=json.readTree(text);if(node.isTextual())node=json.readTree(node.asText());
                row.put(field,node);
            }catch(Exception ex){throw new IllegalStateException("Invalid stored JSON",ex);}
        }
        return row;
    }
    public static class Filter {
        private final List<String> clauses=new ArrayList<>();
        private final List<Object> args=new ArrayList<>();
        public Filter add(String sql,Object... values){clauses.add(sql);Collections.addAll(args,values);return this;}
        public Filter optional(String sql,String value){if(value!=null&&!value.isBlank())add(sql,value);return this;}
        public String sql(){return clauses.isEmpty()?"":" WHERE "+String.join(" AND ",clauses);}
        public Object[] values(){return args.toArray();}
    }
    public static String id(){return UUID.randomUUID().toString();}
    public static Timestamp ts(Instant time){return Timestamp.from(time);}
    public static Timestamp now(){return ts(Instant.now());}
    public static void require(boolean condition,String message){if(!condition)throw new BusinessException(ErrorCode.INVALID_STATE,message,null);}
    public static void version(Map<String,Object> row,long expected){if(((Number)row.get("version")).longValue()!=expected)throw new BusinessException(ErrorCode.VERSION_CONFLICT);}
}
