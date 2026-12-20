package com.campus.mental.support;

import com.campus.mental.common.api.*;
import com.campus.mental.common.exception.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;

@Repository
public class SupportRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public SupportRepository(JdbcTemplate jdbc,ObjectMapper mapper){
        this.jdbc=jdbc;
        this.mapper=mapper;
    }

    public List<Map<String,Object>> list(String sql,Object... args){
        return jdbc.queryForList(sql,args).stream().map(this::normalize).toList();
    }

    public Optional<Map<String,Object>> optional(String sql,Object... args){
        return list(sql,args).stream().findFirst();
    }

    public Map<String,Object> one(String sql,Object... args){
        return optional(sql,args).orElseThrow(()->new BusinessException(ErrorCode.NOT_FOUND));
    }

    public long count(String sql,Object... args){return jdbc.queryForObject(sql,Long.class,args);}
    public int update(String sql,Object... args){return jdbc.update(sql,args);}

    public PageResult<Map<String,Object>> page(String select,String from,Filter filter,String order,PageQuery query){
        String source=from+filter.sql();
        long total=count("SELECT COUNT(*) "+source,filter.values());
        List<Object> args=new ArrayList<>(Arrays.asList(filter.values()));
        args.add(query.getPageSize());
        args.add((query.getPage()-1)*query.getPageSize());
        return new PageResult<>(list(select+" "+source+" ORDER BY "+order+" LIMIT ? OFFSET ?",args.toArray()),
                query.getPage(),query.getPageSize(),total);
    }

    public String encode(Object value){
        try{return mapper.writeValueAsString(value);}
        catch(Exception exception){throw new BusinessException(ErrorCode.INVALID_ARGUMENT);}
    }

    private Map<String,Object> normalize(Map<String,Object> source){
        Map<String,Object> row=new LinkedHashMap<>(source);
        row.replaceAll((key,value)->value instanceof Timestamp ts?ts.toInstant():value instanceof LocalDateTime time?time.toInstant(ZoneOffset.UTC):value);
        for(String field:List.of("publicContacts","backupContacts","channels")){
            Object value=row.get(field);
            if(value==null)continue;
            try{
                String text=value instanceof byte[] bytes?new String(bytes,java.nio.charset.StandardCharsets.UTF_8):value.toString();
                var node=mapper.readTree(text);
                if(node.isTextual())node=mapper.readTree(node.asText());
                row.put(field,node);
            }catch(Exception exception){throw new IllegalStateException("Invalid stored settings JSON",exception);}
        }
        return row;
    }

    public static class Filter {
        private final List<String> clauses=new ArrayList<>();
        private final List<Object> values=new ArrayList<>();
        public Filter add(String clause,Object... args){clauses.add(clause);Collections.addAll(values,args);return this;}
        public Filter optional(String clause,String value){if(value!=null&&!value.isBlank())add(clause,value);return this;}
        public String sql(){return clauses.isEmpty()?"":" WHERE "+String.join(" AND ",clauses);}
        public Object[] values(){return values.toArray();}
    }
    public static String id(){return UUID.randomUUID().toString();}
    public static Timestamp now(){return Timestamp.from(Instant.now());}
    public static Timestamp ts(Instant time){return Timestamp.from(time);}
    public static void version(Map<String,Object> row,long expected){
        if(((Number)row.get("version")).longValue()!=expected)throw new BusinessException(ErrorCode.VERSION_CONFLICT);
    }
    public static void require(boolean condition,String message){
        if(!condition)throw new BusinessException(ErrorCode.INVALID_STATE,message,null);
    }
}
