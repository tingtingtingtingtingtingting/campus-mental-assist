package com.campus.mental.user.dto;

import com.campus.mental.user.Role;
import java.time.Instant;
import java.util.List;

/** Internal joined account and role-specific profile. Never serialize directly to clients. */
public record Person(
        String accountId, String account, String passwordHash, Role role, String status,
        long credentialVersion, long version, Instant createdAt, Instant lastLoginAt,
        String studentId, String teacherId, String name, String studentNumber,
        String employeeNumber, String college, String grade, String className, String nickname,
        String avatarMediaId, String title, Integer experienceYears, String contactPhone,
        List<String> specialties, String introduction, boolean acceptingBookings,
        boolean emergencyReceiver
) {
}
