package com.campus.mental.psychology;

import com.campus.mental.common.api.*;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.*;
import java.util.*;
import static com.campus.mental.psychology.PsychologyRequests.*;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminScaleController {
    private final ScaleService scales;
    private final AssessmentService assessments;
    public AdminScaleController(ScaleService scales,AssessmentService assessments){this.scales=scales;this.assessments=assessments;}
    @GetMapping("/scales")
    public ApiResponse<?> list(@Valid PageQuery page,@RequestParam(required=false) String category,@RequestParam(required=false) String status,@RequestParam(required=false) String keyword){
        return ApiResponse.success(scales.list(true,page,category,status,keyword));
    }
    @PostMapping("/scales")
    public ApiResponse<?> create(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody ScaleInput input){return ApiResponse.success(scales.create(actor,input));}
    @GetMapping("/scales/{id}")
    public ApiResponse<?> detail(@PathVariable String id){return ApiResponse.success(scales.adminDetail(id));}
    @PatchMapping("/scales/{id}")
    public ApiResponse<?> patch(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestBody JsonNode input){return ApiResponse.success(scales.patch(actor,id,input));}
    @PostMapping("/scales/{id}/versions")
    public ApiResponse<?> createVersion(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody VersionAction input){return ApiResponse.success(scales.createVersion(actor,id,input));}
    @GetMapping("/scale-versions/{id}")
    public ApiResponse<?> version(@PathVariable String id){return ApiResponse.success(scales.version(id,false));}
    @PatchMapping("/scale-versions/{id}")
    public ApiResponse<?> save(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody VersionInput input){return ApiResponse.success(scales.saveVersion(actor,id,input));}
    @PostMapping("/scale-versions/{id}/publish")
    public ApiResponse<?> publish(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody VersionAction input){return ApiResponse.success(scales.publish(actor,id,input));}
    @PostMapping("/scales/{id}/{action:online|offline}")
    public ApiResponse<?> availability(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody VersionAction input){
        return ApiResponse.success(scales.availability(actor,id,input,"online".equals(action)));
    }
    @GetMapping("/assessment-statistics")
    public ApiResponse<?> statistics(@RequestParam LocalDate from,@RequestParam LocalDate to,@RequestParam(required=false) String scaleId,@RequestParam(required=false) String scaleVersionId){
        return ApiResponse.success(assessments.statistics(from,to,scaleId,scaleVersionId));
    }
    @GetMapping("/scales/{id}/audit-logs")
    public ApiResponse<?> logs(@PathVariable String id,@Valid PageQuery page){return ApiResponse.success(scales.logs(id,page));}
}
