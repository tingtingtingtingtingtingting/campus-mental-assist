package com.campus.mental.support;

import com.campus.mental.common.api.*;
import com.campus.mental.security.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.*;
import static com.campus.mental.support.SupportRequests.*;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasAnyRole('STUDENT','TEACHER')")
public class NotificationController {
    private final NotificationService notifications;
    private final EmergencySettingsService emergencySettings;
    public NotificationController(NotificationService notifications,EmergencySettingsService emergencySettings){
        this.notifications=notifications;this.emergencySettings=emergencySettings;
    }
    @GetMapping("/emergency-contact-options")
    public ApiResponse<?> contacts(){return ApiResponse.success(emergencySettings.publicOptions());}
    @GetMapping("/me/notifications")
    public ApiResponse<?> notifications(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
        @RequestParam(required=false) String type,@RequestParam(required=false) Boolean unread){
        return ApiResponse.success(notifications.list(actor,page,type,unread));
    }
    @GetMapping("/me/notifications/unread-count")
    public ApiResponse<?> count(@AuthenticationPrincipal AuthPrincipal actor){
        return ApiResponse.success(Map.of("count",notifications.unread(actor.accountId())));
    }
    @DeleteMapping("/me/notifications/{id}")
    public ApiResponse<?> delete(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        notifications.delete(actor, id);
        return ApiResponse.success(null);
    }

    @PostMapping("/me/notifications/{id}/read")
    public ApiResponse<?> read(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){
        return ApiResponse.success(notifications.read(actor,id));
    }
    @PostMapping("/me/notifications/read-all")
    public ApiResponse<?> readAll(@AuthenticationPrincipal AuthPrincipal actor,@RequestParam(required=false) String type){
        return ApiResponse.success(Map.of("updatedCount",notifications.readAll(actor,type)));
    }
    @GetMapping("/me/notification-preferences")
    public ApiResponse<?> preferences(@AuthenticationPrincipal AuthPrincipal actor){
        return ApiResponse.success(notifications.preferences(actor.accountId()));
    }
    @PatchMapping("/me/notification-preferences")
    public ApiResponse<?> update(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody Preferences input){
        return ApiResponse.success(notifications.update(actor,input));
    }
}
