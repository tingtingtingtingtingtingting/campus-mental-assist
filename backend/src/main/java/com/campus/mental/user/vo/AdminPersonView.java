package com.campus.mental.user.vo;

import com.campus.mental.user.dto.Person;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

public record AdminPersonView(String id, @JsonUnwrapped ProfileView profile) {
    public static AdminPersonView from(Person person) {
        return new AdminPersonView(person.studentId() != null ? person.studentId() : person.teacherId(),
                ProfileView.from(person));
    }
}
