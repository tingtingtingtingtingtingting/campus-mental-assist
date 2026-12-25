package com.campus.mental.agent;

import com.campus.mental.chat.ChatModelClient;
import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/workspace/agent")
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
public class AgentController {
    private final WorkspaceConversationService conversations;

    public AgentController(WorkspaceConversationService conversations) {
        this.conversations = conversations;
    }

    public record Turn(@NotBlank @Size(max = 500) String question,
                       @Size(max = 2000) String reply) {}

    public record Question(@NotBlank @Size(max = 500) String question,
                           @Size(max = 6) List<@Valid @NotNull Turn> history,
                           @Size(max = 64) String conversationId) {}

    @GetMapping("/conversations")
    public ApiResponse<?> conversations(@AuthenticationPrincipal AuthPrincipal actor) {
        return ApiResponse.success(conversations.conversations(actor));
    }

    @GetMapping("/conversations/{id}")
    public ApiResponse<?> turns(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        return ApiResponse.success(conversations.turns(actor, id));
    }

    @PostMapping
    public ApiResponse<WorkspaceConversationService.Reply> ask(
            @AuthenticationPrincipal AuthPrincipal actor, @Valid @RequestBody Question input) {
        try {
            return ApiResponse.success(conversations.ask(actor, input));
        } catch (ChatModelClient.ModelFailure failure) {
            throw new BusinessException(ErrorCode.SERVICE_UNAVAILABLE, "回复暂未完成，请稍后重试。", null);
        }
    }
}
