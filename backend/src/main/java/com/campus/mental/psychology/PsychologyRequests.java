package com.campus.mental.psychology;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
import java.util.List;

public final class PsychologyRequests {
    private PsychologyRequests() {}

    public record ScaleInput(@NotBlank @Pattern(regexp="[A-Z0-9_-]{1,64}") String code,
            @NotBlank @Size(max=200) String title,@NotBlank @Size(max=64) String category,
            @NotNull @Size(max=2000) String description,@Size(max=64) String timeEstimate,
            @Size(max=32) String icon,@Size(max=32) String color) {}

    public record VersionInput(@NotNull @Positive Long version,@NotNull JsonNode questions,
            @NotNull JsonNode scoringRule,@Size(max=2000) String reviewReference) {}
    public record VersionAction(@NotNull @Positive Long version,@Size(max=2000) String reviewReference,
            @Size(max=500) String reason) {}
    public record Answer(@NotBlank @Size(max=64) String questionId,@NotBlank @Size(max=64) String optionId) {}
    public record Submission(@NotBlank String scaleId,@NotBlank String scaleVersionId,
            @NotEmpty @Size(max=300) List<@jakarta.validation.Valid Answer> answers) {}
    public record MoodInput(@NotBlank @Pattern(regexp="happy|sad|anxious|angry|confused|peaceful") String mood,
            @NotNull @Min(1) @Max(5) Integer stressLevel,@NotBlank @Pattern(regexp="good|normal|poor") String sleepStatus,
            @Size(max=120) String note,@Positive Long version) {}
    public record MoodOnly(@NotBlank @Pattern(regexp="happy|sad|anxious|angry|confused|peaceful") String mood,
            @Positive Long version) {}
    public record Observation(@NotBlank @Size(max=1000) String text) {}
}
