package com.campus.mental.user.service;

import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.common.security.Passwords;
import com.campus.mental.media.service.MediaService;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PatchFields;
import com.campus.mental.user.dto.PeopleQuery;
import com.campus.mental.user.dto.PeopleRequests.*;
import com.campus.mental.user.dto.Person;
import com.campus.mental.user.repository.PeopleRepository;
import com.campus.mental.user.vo.AdminPersonView;
import com.campus.mental.user.vo.ProfileView;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;

@Service
public class PeopleService {
    private final PeopleRepository people;
    private final PasswordEncoder passwords;
    private final MediaService media;
    private final AuditService audit;

    public PeopleService(PeopleRepository people, PasswordEncoder passwords, MediaService media, AuditService audit) {
        this.people = people;
        this.passwords = passwords;
        this.media = media;
        this.audit = audit;
    }

    public ProfileView profile(AuthPrincipal actor) {
        return ProfileView.from(people.requireAccount(actor.accountId()));
    }

    @Transactional
    public ProfileView patchProfile(AuthPrincipal actor, JsonNode input) {
        Person person = people.lockAccount(actor.accountId());
        Set<String> allowed = switch (person.role()) {
            case STUDENT -> Set.of("nickname", "avatarMediaId");
            case TEACHER -> Set.of("name", "contactPhone", "specialties", "introduction", "avatarMediaId");
            case ADMIN -> Set.of("name", "contactPhone", "avatarMediaId");
        };
        PatchFields patch = new PatchFields(input, allowed);
        verifyVersion(person, patch.version());
        patch.text("avatarMediaId", "avatar_media_id", 64, true);
        if (person.role() == Role.STUDENT) {
            patch.text("nickname", "nickname", 64, true);
        } else {
            patch.text("name", "name", 64, false).text("contactPhone", "contact_phone", 32, true);
            if (person.role() == Role.TEACHER) {
                patch.specialties(people::encodeSpecialties).text("introduction", "introduction", 2000, true);
            }
        }
        if (patch.changes().containsKey("avatar_media_id") && patch.changes().get("avatar_media_id") != null) {
            media.requireOwnedAvatar(actor, (String) patch.changes().get("avatar_media_id"));
        }
        people.updateProfile(person, patch.changes());
        audit.record(actor, "UPDATE_PROFILE", "ACCOUNT", person.accountId(), null, "SUCCESS");
        return profile(actor);
    }

    public PageResult<AdminPersonView> list(Role role, PeopleQuery query) {
        return people.list(role, query);
    }

    public AdminPersonView detail(Role role, String id) {
        return AdminPersonView.from(requirePerson(role, id));
    }

    @Transactional
    public AdminPersonView createStudent(AuthPrincipal actor, StudentCreate input) {
        Passwords.validateNew(input.initialPassword());
        String accountId = UUID.randomUUID().toString();
        String studentId = UUID.randomUUID().toString();
        people.insertAccount(accountId, input.account().trim(), passwords.encode(input.initialPassword()), Role.STUDENT);
        people.insertStudent(studentId, accountId, input);
        audit.record(actor, "CREATE_STUDENT", "STUDENT", studentId, null, "SUCCESS");
        return detail(Role.STUDENT, studentId);
    }

    @Transactional
    public AdminPersonView createTeacher(AuthPrincipal actor, TeacherCreate input) {
        Passwords.validateNew(input.initialPassword());
        String accountId = UUID.randomUUID().toString();
        String teacherId = UUID.randomUUID().toString();
        people.insertAccount(accountId, input.account().trim(), passwords.encode(input.initialPassword()), Role.TEACHER);
        people.insertTeacher(teacherId, accountId, input);
        audit.record(actor, "CREATE_TEACHER", "TEACHER", teacherId, null, "SUCCESS");
        return detail(Role.TEACHER, teacherId);
    }

    @Transactional
    public AdminPersonView patch(AuthPrincipal actor, Role role, String id, JsonNode input) {
        Person person = people.lockAccount(requirePerson(role, id).accountId());
        PatchFields patch;
        if (role == Role.STUDENT) {
            patch = new PatchFields(input, Set.of("name", "studentNumber", "college", "grade", "className"));
            patch.text("name", "name", 64, false).text("studentNumber", "student_number", 64, false)
                    .text("college", "college", 128, false).text("grade", "grade", 64, false)
                    .text("className", "class_name", 128, true);
        } else {
            patch = new PatchFields(input, Set.of("name", "employeeNumber", "title", "experienceYears",
                    "contactPhone", "specialties", "introduction", "acceptingBookings", "emergencyReceiver"));
            patch.text("name", "name", 64, false).text("employeeNumber", "employee_number", 64, false)
                    .text("title", "title", 128, true).integer("experienceYears", "experience_years", 0, 80)
                    .text("contactPhone", "contact_phone", 32, true).specialties(people::encodeSpecialties)
                    .text("introduction", "introduction", 2000, true)
                    .bool("acceptingBookings", "accepting_bookings").bool("emergencyReceiver", "emergency_receiver");
        }
        verifyVersion(person, patch.version());
        people.updateProfile(person, patch.changes());
        audit.record(actor, "UPDATE_" + role.name(), role.name(), id, null, "SUCCESS");
        return detail(role, id);
    }

    @Transactional
    public AdminPersonView changeStatus(AuthPrincipal actor, Role role, String id, StatusChange input) {
        Person person = people.lockAccount(requirePerson(role, id).accountId());
        verifyVersion(person, input.version());
        if (!Set.of("ACTIVE", "DISABLED").contains(input.status())) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        if (!person.status().equals(input.status())) {
            people.updateStatus(person.accountId(), input.status());
            if ("DISABLED".equals(input.status())) people.revokeSessions(person.accountId(), Instant.now());
            audit.record(actor, "CHANGE_STATUS", role.name(), id, input.reason().trim(), "SUCCESS");
        }
        return detail(role, id);
    }

    @Transactional
    public void resetPassword(AuthPrincipal actor, Role role, String id, PasswordReset input) {
        Passwords.validateNew(input.newPassword());
        Person person = people.lockAccount(requirePerson(role, id).accountId());
        verifyVersion(person, input.version());
        people.updatePassword(person.accountId(), passwords.encode(input.newPassword()));
        people.revokeSessions(person.accountId(), Instant.now());
        audit.record(actor, "RESET_PASSWORD", role.name(), id, input.reason().trim(), "SUCCESS");
    }

    private Person requirePerson(Role role, String id) {
        return role == Role.STUDENT ? people.requireStudent(id) : people.requireTeacher(id);
    }

    private static void verifyVersion(Person person, long version) {
        if (person.version() != version) throw new BusinessException(ErrorCode.VERSION_CONFLICT);
        if (person.name() == null) throw new BusinessException(ErrorCode.NOT_FOUND);
    }
}
