package com.campus.mental.security;

import com.campus.mental.user.Role;
import com.campus.mental.user.dto.Person;

public record AuthPrincipal(String accountId, Role role, String studentId, String teacherId,
                            String sessionId) {
    public static AuthPrincipal from(Person person, String sessionId) {
        return new AuthPrincipal(person.accountId(), person.role(), person.studentId(), person.teacherId(), sessionId);
    }
}
