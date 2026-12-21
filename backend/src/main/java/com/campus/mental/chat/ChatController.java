package com.campus.mental.chat;

import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.common.api.PageQuery;
import com.campus.mental.security.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/me/ai-sessions")
@PreAuthorize("hasRole('STUDENT')")
public class ChatController {
    private final ChatService chat;

    public ChatController(ChatService chat) {
        this.chat = chat;
    }

    @PostMapping
    public ApiResponse<?> start(@AuthenticationPrincipal AuthPrincipal actor) {
        return ApiResponse.success(chat.start(actor));
    }

    @GetMapping("/active")
    public ApiResponse<?> active(@AuthenticationPrincipal AuthPrincipal actor) {
        return ApiResponse.success(chat.active(actor));
    }

    @GetMapping("/{id}")
    public ApiResponse<?> session(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        return ApiResponse.success(chat.session(actor, id));
    }

    @GetMapping("/{id}/messages")
    public ApiResponse<?> messages(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                   @Valid PageQuery page) {
        return ApiResponse.success(chat.messages(actor, id, page));
    }

    @PostMapping("/{id}/messages")
    public ResponseEntity<ApiResponse<?>> send(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                               @Valid @RequestBody ChatRequests.SendMessage input) {
        return accepted(chat.send(actor, id, input));
    }

    @GetMapping("/{id}/messages/{messageId}")
    public ApiResponse<?> result(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                 @PathVariable String messageId) {
        return ApiResponse.success(chat.result(actor, id, messageId));
    }

    @PostMapping("/{id}/messages/{messageId}/retry")
    public ResponseEntity<ApiResponse<?>> retry(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                @PathVariable String messageId) {
        return accepted(chat.retry(actor, id, messageId));
    }

    @PostMapping("/{id}/finish")
    public ResponseEntity<ApiResponse<?>> finish(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                                 @Valid @RequestBody ChatRequests.Version input) {
        return accepted(chat.finish(actor, id, input));
    }

    @PostMapping("/{id}/discard")
    public ApiResponse<?> discard(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                  @Valid @RequestBody ChatRequests.Version input) {
        return ApiResponse.success(chat.discard(actor, id, input));
    }

    private ResponseEntity<ApiResponse<?>> accepted(Map<String, Object> result) {
        return ResponseEntity.status("PROCESSING".equals(result.get("status")) ? 202 : 200)
                .body(ApiResponse.success(result));
    }
}
