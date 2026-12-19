package com.campus.mental.common.security;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import java.nio.charset.StandardCharsets;

public final class Passwords {
    private Passwords() {}

    public static void validateNew(String password) {
        int bytes = password == null ? 0 : password.getBytes(StandardCharsets.UTF_8).length;
        if (bytes < 8 || bytes > 72 || password == null || password.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "密码须为 8–72 个 UTF-8 字节", null);
        }
    }

    public static boolean canVerify(String password) {
        return password != null && !password.isEmpty() &&
                password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }
}
