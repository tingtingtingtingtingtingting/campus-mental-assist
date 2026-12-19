package com.campus.mental.common.api;

import com.campus.mental.common.web.RequestIdFilter;
import com.fasterxml.jackson.annotation.JsonInclude;
import org.slf4j.MDC;

import java.util.Map;

public record ApiResponse<T>(
        String code,
        String message,
        T data,
        @JsonInclude(JsonInclude.Include.NON_NULL) Map<String, Object> details,
        String requestId
) {
    public static <T> ApiResponse<T> success(T data) {
        return new ApiResponse<>("OK", "成功", data, null, MDC.get(RequestIdFilter.MDC_KEY));
    }

    public static ApiResponse<Void> error(String code, String message, Map<String, Object> details) {
        return new ApiResponse<>(code, message, null, details, MDC.get(RequestIdFilter.MDC_KEY));
    }
}
