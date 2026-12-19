package com.campus.mental.auth.vo;

import com.campus.mental.user.Role;
import com.campus.mental.user.vo.ProfileView;

public record LoginResult(String accessToken, long expiresIn, String refreshToken, long refreshExpiresIn,
                          Role role, String accountId, String studentId, String teacherId, ProfileView profile) {}
