package com.campus.mental.user.vo;

import com.campus.mental.user.Role;
import com.campus.mental.user.dto.Person;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ProfileView(
        String accountId, String account, Role role, String status, String studentId,
        String teacherId, String name, String nickname, String avatarMediaId, String studentNumber,
        String employeeNumber, String college, String grade, String className,
        String title, Integer experienceYears, String contactPhone, List<String> specialties,
        String introduction, Boolean acceptingBookings, Boolean emergencyReceiver,
        Instant lastLoginAt, long version
) {
    public static ProfileView from(Person p) {
        return new ProfileView(p.accountId(), p.account(), p.role(), p.status(), p.studentId(),
                p.teacherId(), p.name(), p.nickname(), p.avatarMediaId(), p.studentNumber(),
                p.employeeNumber(), p.college(), p.grade(), p.className(), p.title(), p.experienceYears(),
                p.contactPhone(), p.role() == Role.TEACHER ? p.specialties() : null, p.introduction(),
                p.role() == Role.TEACHER ? p.acceptingBookings() : null,
                p.role() == Role.TEACHER ? p.emergencyReceiver() : null,
                p.lastLoginAt(), p.version());
    }
}
