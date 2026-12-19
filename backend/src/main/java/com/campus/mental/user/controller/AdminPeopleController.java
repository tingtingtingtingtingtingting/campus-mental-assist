package com.campus.mental.user.controller;

import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleQuery;
import com.campus.mental.user.dto.PeopleRequests.*;
import com.campus.mental.user.service.AssignmentService;
import com.campus.mental.user.service.AssignmentService.AssignmentView;
import com.campus.mental.user.service.PeopleService;
import com.campus.mental.user.service.StudentImportService;
import com.campus.mental.user.vo.AdminPersonView;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "管理员人员管理")
public class AdminPeopleController {
    private final PeopleService people;
    private final AssignmentService assignments;
    private final StudentImportService imports;

    public AdminPeopleController(PeopleService people, AssignmentService assignments, StudentImportService imports) {
        this.people = people;
        this.assignments = assignments;
        this.imports = imports;
    }

    @GetMapping("/students")
    public ApiResponse<PageResult<AdminPersonView>> students(@Valid @ModelAttribute PeopleQuery query) {
        return ApiResponse.success(people.list(Role.STUDENT, query));
    }
    @PostMapping("/students")
    public ApiResponse<AdminPersonView> createStudent(@AuthenticationPrincipal AuthPrincipal actor,
                                                       @Valid @RequestBody StudentCreate input) {
        return ApiResponse.success(people.createStudent(actor, input));
    }
    @GetMapping("/students/{id}")
    public ApiResponse<AdminPersonView> student(@PathVariable String id) {
        return ApiResponse.success(people.detail(Role.STUDENT, id));
    }
    @PatchMapping("/students/{id}")
    public ApiResponse<AdminPersonView> patchStudent(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                      @RequestBody JsonNode input) {
        return ApiResponse.success(people.patch(actor, Role.STUDENT, id, input));
    }
    @PostMapping("/students/{id}/status")
    public ApiResponse<AdminPersonView> studentStatus(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                       @Valid @RequestBody StatusChange input) {
        return ApiResponse.success(people.changeStatus(actor, Role.STUDENT, id, input));
    }
    @PostMapping("/students/{id}/reset-password")
    public ApiResponse<Void> studentPassword(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                              @Valid @RequestBody PasswordReset input) {
        people.resetPassword(actor, Role.STUDENT, id, input);
        return ApiResponse.success(null);
    }
    @PostMapping(value = "/students/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<StudentImportService.ImportResult> importStudents(@AuthenticationPrincipal AuthPrincipal actor,
                @RequestParam("file") MultipartFile file, @RequestParam StudentImportService.Mode mode,
                @RequestHeader(value = "Idempotency-Key", required = false) String key) {
        return ApiResponse.success(imports.importStudents(actor, file, mode, key));
    }
    @GetMapping("/teachers")
    public ApiResponse<PageResult<AdminPersonView>> teachers(@Valid @ModelAttribute PeopleQuery query) {
        return ApiResponse.success(people.list(Role.TEACHER, query));
    }
    @PostMapping("/teachers")
    public ApiResponse<AdminPersonView> createTeacher(@AuthenticationPrincipal AuthPrincipal actor,
                                                       @Valid @RequestBody TeacherCreate input) {
        return ApiResponse.success(people.createTeacher(actor, input));
    }
    @GetMapping("/teachers/{id}")
    public ApiResponse<AdminPersonView> teacher(@PathVariable String id) {
        return ApiResponse.success(people.detail(Role.TEACHER, id));
    }
    @PatchMapping("/teachers/{id}")
    public ApiResponse<AdminPersonView> patchTeacher(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                      @RequestBody JsonNode input) {
        return ApiResponse.success(people.patch(actor, Role.TEACHER, id, input));
    }
    @PostMapping("/teachers/{id}/status")
    public ApiResponse<AdminPersonView> teacherStatus(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                       @Valid @RequestBody StatusChange input) {
        return ApiResponse.success(people.changeStatus(actor, Role.TEACHER, id, input));
    }
    @PostMapping("/teachers/{id}/reset-password")
    public ApiResponse<Void> teacherPassword(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                              @Valid @RequestBody PasswordReset input) {
        people.resetPassword(actor, Role.TEACHER, id, input);
        return ApiResponse.success(null);
    }
    @GetMapping("/student-assignments")
    public ApiResponse<PageResult<AssignmentView>> assignments(@RequestParam(required = false) String studentId,
                @RequestParam(required = false) String teacherId, @RequestParam(required = false) Boolean active,
                @Valid @ModelAttribute PageQuery page) {
        return ApiResponse.success(assignments.list(studentId, teacherId, active, page));
    }
    @PostMapping("/student-assignments")
    public ApiResponse<AssignmentView> assign(@AuthenticationPrincipal AuthPrincipal actor,
                                              @Valid @RequestBody AssignmentCreate input) {
        return ApiResponse.success(assignments.assign(actor, input));
    }
    @PostMapping("/student-assignments/{id}/end")
    public ApiResponse<AssignmentView> endAssignment(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                     @Valid @RequestBody AssignmentEnd input) {
        return ApiResponse.success(assignments.end(actor, id, input));
    }
}
