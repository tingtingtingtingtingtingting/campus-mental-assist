package com.campus.mental.user.dto;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

/** Builds a patch only from explicitly whitelisted request fields and fixed database columns. */
public final class PatchFields {
    private final JsonNode input;
    private final Map<String, Object> changes = new LinkedHashMap<>();

    public PatchFields(JsonNode input, Set<String> allowed) {
        if (input == null || !input.isObject()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        this.input = input;
        Iterator<String> fields = input.fieldNames();
        while (fields.hasNext()) {
            String field = fields.next();
            if (!field.equals("version") && !allowed.contains(field)) throw invalid(field);
        }
    }

    public long version() {
        JsonNode value = input.get("version");
        if (value == null || !value.isIntegralNumber() || !value.canConvertToLong() || value.longValue() < 1) {
            throw invalid("version");
        }
        return value.longValue();
    }

    public PatchFields text(String field, String column, int max, boolean nullable) {
        if (!input.has(field)) return this;
        JsonNode value = input.get(field);
        if (value.isNull() && nullable) {
            changes.put(column, null);
            return this;
        }
        if (!value.isTextual() || value.asText().trim().length() > max
                || (!nullable && value.asText().isBlank())) throw invalid(field);
        changes.put(column, value.asText().trim());
        return this;
    }

    public PatchFields bool(String field, String column) {
        if (!input.has(field)) return this;
        if (!input.get(field).isBoolean()) throw invalid(field);
        changes.put(column, input.get(field).booleanValue());
        return this;
    }

    public PatchFields integer(String field, String column, int min, int max) {
        if (!input.has(field)) return this;
        JsonNode value = input.get(field);
        if (value.isNull()) {
            changes.put(column, null);
            return this;
        }
        if (!value.isIntegralNumber() || !value.canConvertToInt() || value.intValue() < min || value.intValue() > max) {
            throw invalid(field);
        }
        changes.put(column, value.intValue());
        return this;
    }

    public PatchFields specialties(Function<List<String>, String> encoder) {
        if (!input.has("specialties")) return this;
        JsonNode value = input.get("specialties");
        if (!value.isArray() || value.size() > 20) throw invalid("specialties");
        List<String> items = new ArrayList<>();
        for (JsonNode item : value) {
            if (!item.isTextual() || item.asText().isBlank() || item.asText().length() > 64) {
                throw invalid("specialties");
            }
            items.add(item.asText().trim());
        }
        changes.put("specialties", encoder.apply(items.stream().distinct().toList()));
        return this;
    }

    public Map<String, Object> changes() { return changes; }

    private static BusinessException invalid(String field) {
        return new BusinessException(ErrorCode.INVALID_ARGUMENT, "字段不合法：" + field, Map.of("field", field));
    }
}
