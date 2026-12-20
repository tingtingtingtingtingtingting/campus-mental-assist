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
@PreAuthorize("hasRole('STUDENT')")
public class StudentSupportController {
    private final EmergencyService emergency;
    private final FeedbackService feedback;
    public StudentSupportController(EmergencyService emergency,FeedbackService feedback){this.emergency=emergency;this.feedback=feedback;}
    @PostMapping("/me/emergency-requests")
    public ApiResponse<?> submit(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody EmergencyInput input,
                                 @RequestHeader(value="Idempotency-Key",required=false) String key){
        return ApiResponse.success(emergency.submit(actor,input,key));
    }
    @GetMapping("/me/emergency-requests")
    public ApiResponse<?> requests(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page){
        return ApiResponse.success(emergency.studentList(actor,page));
    }
    @GetMapping("/me/emergency-requests/{id}")
    public ApiResponse<?> request(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){
        return ApiResponse.success(emergency.studentDetail(actor,id));
    }
    @PostMapping("/me/feedback")
    public ApiResponse<?> createFeedback(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody FeedbackInput input,
                                         @RequestHeader(value="Idempotency-Key",required=false) String key){
        return ApiResponse.success(feedback.create(actor,input,key));
    }
    @GetMapping("/me/feedback")
    public ApiResponse<?> feedback(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page){
        return ApiResponse.success(feedback.studentList(actor,page));
    }
    @GetMapping("/me/feedback/{id}")
    public ApiResponse<?> feedbackDetail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){
        return ApiResponse.success(feedback.studentDetail(actor,id));
    }
}
