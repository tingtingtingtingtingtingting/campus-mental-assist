package com.campus.mental.user.dto;

import jakarta.validation.constraints.*;
import java.util.List;

public final class PeopleRequests {
    private PeopleRequests() {}

    public record StudentCreate(
            @NotBlank @Size(max = 64) String account,
            @NotBlank String initialPassword,
            @NotBlank @Size(max = 64) String name,
            @NotBlank @Size(max = 64) String studentNumber,
            @NotBlank @Size(max = 128) String college,
            @NotBlank @Size(max = 64) String grade,
            @Size(max = 128) String className
    ) {}

    public record TeacherCreate(
            @NotBlank @Size(max = 64) String account,
            @NotBlank String initialPassword,
            @NotBlank @Size(max = 64) String name,
            @NotBlank @Size(max = 64) String employeeNumber,
            @Size(max = 128) String title,
            @Min(0) @Max(80) Integer experienceYears,
            @Size(max = 32) String contactPhone,
            @NotNull @Size(max = 20) List<@NotBlank @Size(max = 64) String> specialties,
            @Size(max = 2000) String introduction,
            @NotNull Boolean acceptingBookings,
            @NotNull Boolean emergencyReceiver
    ) {}

    public record StatusChange(@NotNull String status, @NotBlank @Size(max = 500) String reason,
                               @Min(1) long version) {}
    public record PasswordReset(@NotBlank String newPassword, @NotBlank @Size(max = 500) String reason,
                                @Min(1) long version) {}
    public record AssignmentCreate(@NotBlank String studentId, @NotBlank String teacherId,
                                   @NotBlank @Size(max = 500) String reason) {}
    public record AssignmentEnd(@NotBlank @Size(max = 500) String reason, @Min(1) long version) {}
}
