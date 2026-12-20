package com.campus.mental.support;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public final class SupportRequests {
    private SupportRequests(){}
    public record EmergencyInput(@Size(max=1000) String message,@Size(max=32) String contactPhone,@Size(max=64) String preferredContactMethod){}
    public record Version(@NotNull @Positive Long version){}
    public record EmergencyNote(@NotNull @Positive Long version,@NotBlank @Size(max=2000) String note){}
    public record Transfer(@NotNull @Positive Long version,@NotBlank String toTeacherId,@NotBlank @Size(max=500) String reason){}
    public record TransferResponse(@NotNull @Positive Long version,@NotBlank String transferId,@NotNull Boolean accept){}
    public record TransferCancel(@NotNull @Positive Long version,@NotBlank String transferId,@Size(max=500) String reason){}
    public record EmergencyClose(@NotNull @Positive Long version,@NotBlank @Size(max=2000) String note,Boolean followUpRequired){}
    public record Contact(@NotBlank @Size(max=64) String id,@NotBlank @Size(max=128) String label,@Size(max=32) String phone,@Size(max=300) String description){}
    public record Channel(@NotBlank String type,@NotNull Boolean enabled){}
    public record Settings(@NotNull @Positive Long version,@Min(30) @Max(86400) Integer ackTimeoutSeconds,
        @Size(max=10) List<@Valid Contact> backupContacts,@Size(max=10) List<@Valid Contact> publicContacts,
        @Size(max=10) List<@Valid Channel> channels,@Size(max=1000) String serviceDescription){}
    public record FeedbackInput(@Size(max=200) String title,@Size(max=2000) String content,@Size(max=64) String type,@Size(max=32) String contactPhone){}
    public record FeedbackAction(@NotNull @Positive Long version,@Size(max=2000) String reply){}
    public record Preferences(@NotNull @Positive Long version,Boolean bookingEnabled,Boolean followUpEnabled,Boolean feedbackEnabled,
        Boolean treeReplyEnabled,Boolean assessmentReminderEnabled,Boolean moodReminderEnabled){}
}
