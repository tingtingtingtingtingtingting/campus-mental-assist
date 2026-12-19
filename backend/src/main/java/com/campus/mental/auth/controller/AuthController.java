package com.campus.mental.auth.controller;

import com.campus.mental.auth.dto.AuthRequests;
import com.campus.mental.auth.service.AuthService;
import com.campus.mental.auth.vo.LoginResult;
import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "账号认证")
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth) { this.auth = auth; }

    @PostMapping("/login")
    public ApiResponse<LoginResult> login(@Valid @RequestBody AuthRequests.Login input) {
        return ApiResponse.success(auth.login(input));
    }

    @PostMapping("/refresh")
    public ApiResponse<LoginResult> refresh(@Valid @RequestBody AuthRequests.Refresh input) {
        return ApiResponse.success(auth.refresh(input));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(@AuthenticationPrincipal AuthPrincipal actor) {
        auth.logout(actor);
        return ApiResponse.success(null);
    }

    @PostMapping("/change-password")
    public ApiResponse<Void> changePassword(@AuthenticationPrincipal AuthPrincipal actor,
                                            @Valid @RequestBody AuthRequests.ChangePassword input) {
        auth.changePassword(actor, input);
        return ApiResponse.success(null);
    }
}
