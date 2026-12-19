package com.campus.mental.common.exception;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    INVALID_ARGUMENT(HttpStatus.BAD_REQUEST, "请求参数不合法"),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "请先登录"),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "账号或密码错误"),
    TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "登录已失效，请重新登录"),
    ACCOUNT_DISABLED(HttpStatus.FORBIDDEN, "账号已停用"),
    DUPLICATE_RECORD(HttpStatus.CONFLICT, "账号、学号或工号已存在"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "无权访问"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "记录不存在或不可见"),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "请求方法不支持"),
    VERSION_CONFLICT(HttpStatus.CONFLICT, "数据已更新，请刷新后重试"),
    INVALID_STATE(HttpStatus.CONFLICT, "当前状态不允许此操作"),
    IDEMPOTENCY_CONFLICT(HttpStatus.CONFLICT, "请求标识已用于其他操作"),
    FILE_TOO_LARGE(HttpStatus.PAYLOAD_TOO_LARGE, "文件超过大小限制"),
    UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "请求内容类型不支持"),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "请求过于频繁"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "服务异常，请稍后重试"),
    SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "服务暂不可用");

    private final HttpStatus status;
    private final String message;

    ErrorCode(HttpStatus status, String message) {
        this.status = status;
        this.message = message;
    }

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
