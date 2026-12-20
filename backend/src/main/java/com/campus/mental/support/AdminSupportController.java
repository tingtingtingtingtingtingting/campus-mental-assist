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
@PreAuthorize("hasRole('ADMIN')")
public class AdminSupportController {
    private final EmergencySettingsService settings;
    private final FeedbackService feedback;
    private final WorkspaceSummaryService summary;
    public AdminSupportController(EmergencySettingsService settings,FeedbackService feedback,WorkspaceSummaryService summary){
        this.settings=settings;this.feedback=feedback;this.summary=summary;
    }
    @GetMapping("/admin/emergency-settings")
    public ApiResponse<?> settings(){return ApiResponse.success(settings.settings());}
    @PatchMapping("/admin/emergency-settings")
    public ApiResponse<?> update(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody Settings input){
        return ApiResponse.success(settings.update(actor,input));
    }
    @GetMapping("/admin/feedback")
    public ApiResponse<?> feedback(@Valid PageQuery page,@RequestParam(required=false) String keyword,@RequestParam(required=false) String status,
        @RequestParam(required=false) String type,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(feedback.list(page,keyword,status,type,from,to));
    }
    @GetMapping("/admin/feedback/{id}")
    public ApiResponse<?> detail(@PathVariable String id){return ApiResponse.success(feedback.adminDetail(id));}
    @PostMapping("/admin/feedback/{id}/{action:process|resolve}")
    public ApiResponse<?> act(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody FeedbackAction input){
        return ApiResponse.success(feedback.act(actor,id,input,"resolve".equals(action)));
    }
    @GetMapping("/admin/management-summary")
    public ApiResponse<?> summary(){return ApiResponse.success(summary.management());}
}
