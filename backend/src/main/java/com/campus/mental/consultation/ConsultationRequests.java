package com.campus.mental.consultation;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class ConsultationRequests {
    private ConsultationRequests(){}
    public record SlotInput(@NotNull Instant startAt,@NotNull Instant endAt,@NotBlank @Size(max=200) String location,@Size(max=500) String note){}
    public record SlotBatch(@NotEmpty @Size(max=35) List<@Valid SlotInput> slots){}
    public record SlotPatch(@NotBlank String id,@NotNull @Positive Long version,Instant startAt,Instant endAt,@Size(max=200) String location,@Size(max=500) String note){}
    public record SlotPatches(@NotEmpty @Size(max=35) List<@Valid SlotPatch> items){}
    public record Action(@NotNull @Positive Long version,@Size(max=500) String reason){}
    public record Preparation(@NotBlank @Size(max=500) String topic,@Size(max=500) String expectation,@Size(max=500) String notes){}
    public record SharedArtifacts(@Size(max=10) List<@NotBlank String> summaryIds){}
    public record BookingInput(@NotBlank String slotId,@NotBlank @Size(max=64) String contactName,@Size(max=32) String contactPhone,
                               @NotNull @Valid Preparation preparation,@Valid SharedArtifacts sharedArtifacts){}
    public record ProposalInput(@NotNull @Positive Long version,@NotBlank String proposedSlotId,@Size(max=500) String reason){}
    public record ProposalResponse(@NotNull @Positive Long version,@NotBlank String proposalId,@NotNull Boolean accept){}
    public record Rating(@Min(1) @Max(5) int stars,@Size(max=500) String comment){}
    public record NoteInput(@NotNull Instant consultedAt,@Size(max=128) String topicCategory,@NotBlank @Size(max=10000) String content,
                            @Size(max=5000) String recommendation){}
    public record FollowUpInput(@NotNull Instant scheduledAt,@NotBlank @Size(max=500) String purpose){}
    public record Completion(@NotNull @Positive Long version,@NotNull @Valid NoteInput consultationNote,
                             @NotNull Boolean followUpRequired,@Valid FollowUpInput followUp){}
    public record NewCase(@NotBlank String studentId,String sourceBookingId,String sourceEmergencyRequestId,@NotBlank @Size(max=500) String reason){}
    public record CloseCase(@NotNull @Positive Long version,@NotBlank @Size(max=500) String closeReason){}
    public record NewFollowUp(@NotBlank String caseId,@NotNull Instant scheduledAt,@NotBlank @Size(max=500) String purpose){}
    public record EditFollowUp(@NotNull @Positive Long version,Instant scheduledAt,@Size(max=500) String purpose){}
    public record FinishFollowUp(@NotNull @Positive Long version,@NotBlank @Size(max=2000) String result){}
}
