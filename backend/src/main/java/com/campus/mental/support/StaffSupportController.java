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
@PreAuthorize("hasRole('TEACHER')")
public class StaffSupportController {
    private final EmergencyService emergency;
    private final WorkspaceSummaryService summary;
    public StaffSupportController(EmergencyService emergency,WorkspaceSummaryService summary){this.emergency=emergency;this.summary=summary;}
    @GetMapping("/staff/emergency-requests")
    public ApiResponse<?> requests(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String status){
        return ApiResponse.success(emergency.staffList(actor,page,status));
    }
    @GetMapping("/staff/emergency-requests/{id}")
    public ApiResponse<?> detail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){
        return ApiResponse.success(emergency.staffDetail(actor,id));
    }
    @PostMapping("/staff/emergency-requests/{id}/claim")
    public ApiResponse<?> claim(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Version input){
        return ApiResponse.success(emergency.claim(actor,id,input));
    }
    @PostMapping("/staff/emergency-requests/{id}/notes")
    public ApiResponse<?> note(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody EmergencyNote input){
        return ApiResponse.success(emergency.note(actor,id,input));
    }
    @GetMapping("/staff/emergency-requests/{id}/transfer-candidates")
    public ApiResponse<?> candidates(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){
        return ApiResponse.success(Map.of("items",emergency.candidates(actor,id)));
    }
    @PostMapping("/staff/emergency-requests/{id}/transfer")
    public ApiResponse<?> transfer(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Transfer input){
        return ApiResponse.success(emergency.propose(actor,id,input));
    }
    @PostMapping("/staff/emergency-requests/{id}/transfer-response")
    public ApiResponse<?> respond(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody TransferResponse input){
        return ApiResponse.success(emergency.respond(actor,id,input));
    }
    @PostMapping("/staff/emergency-requests/{id}/transfer-cancel")
    public ApiResponse<?> cancel(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody TransferCancel input){
        return ApiResponse.success(emergency.cancelTransfer(actor,id,input));
    }
    @PostMapping("/staff/emergency-requests/{id}/close")
    public ApiResponse<?> close(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody EmergencyClose input){
        return ApiResponse.success(emergency.close(actor,id,input));
    }
    @GetMapping("/staff/dashboard")
    public ApiResponse<?> dashboard(@AuthenticationPrincipal AuthPrincipal actor,@RequestParam LocalDate from,@RequestParam LocalDate to){
        return ApiResponse.success(summary.dashboard(actor,from,to));
    }
}
