package com.campus.mental.content;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@Repository
public class ContentRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public ContentRepository(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    public List<Map<String, Object>> list(String sql, Object... args) {
        return jdbc.queryForList(sql, args).stream().map(this::normalize).toList();
    }

    public Map<String, Object> one(String sql, Object... args) {
        return list(sql, args).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    public long count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Long.class, args);
    }

    public int update(String sql, Object... args) {
        return jdbc.update(sql, args);
    }

    public void versionedUpdate(String sql, Object... args) {
        if (update(sql, args) != 1) throw new BusinessException(ErrorCode.VERSION_CONFLICT);
    }

    public PageResult<Map<String, Object>> page(String select, String from, Filters filters,
                                                  String order, PageQuery page) {
        String suffix = from + filters.sql();
        long total = count("SELECT COUNT(*) " + suffix, filters.args.toArray());
        List<Object> args = new ArrayList<>(filters.args);
        args.add(page.getPageSize());
        args.add((page.getPage() - 1) * page.getPageSize());
        var rows = list(select + " " + suffix + " ORDER BY " + order + " LIMIT ? OFFSET ?", args.toArray());
        return new PageResult<>(rows, page.getPage(), page.getPageSize(), total);
    }

    public String json(List<String> values) {
        try {
            return mapper.writeValueAsString(values);
        } catch (Exception ex) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        }
    }

    private Map<String, Object> normalize(Map<String, Object> source) {
        Map<String, Object> row = new LinkedHashMap<>(source);
        row.replaceAll((k, v) -> v instanceof Timestamp ts ? ts.toInstant() : v);
        if (row.get("tags") instanceof byte[] bytes) row.put("tags",new String(bytes,java.nio.charset.StandardCharsets.UTF_8));
        if (row.get("tags") instanceof String json) {
            try {
                JsonNode parsed = mapper.readTree(json);
                if (parsed.isTextual()) parsed = mapper.readTree(parsed.asText());
                row.put("tags", mapper.convertValue(parsed, new TypeReference<List<String>>() {}));
            } catch (Exception ex) {
                throw new IllegalStateException("Invalid stored tags", ex);
            }
        }
        return row;
    }

    public static class Filters {
        private final List<String> conditions = new ArrayList<>();
        private final List<Object> args = new ArrayList<>();
        public Filters add(String sql, Object... values) {
            conditions.add(sql);
            Collections.addAll(args, values);
            return this;
        }
        public Filters optional(String sql, String value) {
            if (value != null && !value.isBlank()) add(sql, value);
            return this;
        }
        public String sql() {
            return conditions.isEmpty() ? "" : " WHERE " + String.join(" AND ", conditions);
        }
    }

    public static Timestamp now() { return Timestamp.from(Instant.now()); }
    public static String id() { return UUID.randomUUID().toString(); }
}
