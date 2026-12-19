package com.campus.mental.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class AuthRequests {
    private AuthRequests() {}
    public enum ClientType { MINI_PROGRAM, WEB }
    public record Login(@NotBlank @Size(max = 64) String account, @NotBlank @Size(max = 72) String password,
                        @NotNull ClientType clientType) {}
    public record Refresh(@NotBlank @Size(max = 256) String refreshToken, @NotNull ClientType clientType) {}
    public record ChangePassword(@NotBlank @Size(max = 72) String currentPassword, @NotBlank String newPassword) {}
}
