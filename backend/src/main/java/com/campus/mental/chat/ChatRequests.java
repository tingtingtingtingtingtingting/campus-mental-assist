package com.campus.mental.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public final class ChatRequests {
    private ChatRequests() {}

    public record SendMessage(
            @NotBlank @Size(max = 128) String clientMessageId,
            @NotBlank String modality,
            @Size(max = 2000) String text,
            String voiceMediaId) {}

    public record Version(@NotNull @Positive Long version) {}
}
