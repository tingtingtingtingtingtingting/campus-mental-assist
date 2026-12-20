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
@RequestMapping("/api/v1/staff")
@PreAuthorize("hasRole('TEACHER')")
public class StaffEmotionController {
    private final EmotionService emotions;
    private final AssessmentService assessments;
    public StaffEmotionController(EmotionService emotions,AssessmentService assessments){this.emotions=emotions;this.assessments=assessments;}
    @GetMapping("/student-emotion-overview")
    public ApiResponse<?> overview(){return ApiResponse.success(emotions.overview());}
    @GetMapping("/student-emotions")
    public ApiResponse<?> students(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
        @RequestParam(required=false) String keyword,@RequestParam(required=false) String college,@RequestParam(required=false) String assignedTeacherId,
        @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.students(actor,page,keyword,college,assignedTeacherId,from,to,source));
    }
    @GetMapping("/students/{id}/emotion-profile")
    public ApiResponse<?> profile(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(emotions.profile(actor,id));}
    @GetMapping("/students/{id}/emotion-records")
    public ApiResponse<?> records(@PathVariable String id,@Valid PageQuery page,@RequestParam(required=false) LocalDate from,
        @RequestParam(required=false) LocalDate to,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.records(id,true,from,to,source,page));
    }
    @GetMapping("/students/{id}/emotion-trend")
    public ApiResponse<?> trend(@PathVariable String id,@RequestParam LocalDate from,@RequestParam LocalDate to,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.trend(id,true,from,to,source));
    }
    @GetMapping("/students/{id}/emotion-calendar")
    public ApiResponse<?> calendar(@PathVariable String id,@RequestParam YearMonth month,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.calendar(id,true,month,source));
    }
    @GetMapping("/students/{id}/assessments")
    public ApiResponse<?> assessments(@PathVariable String id,@Valid PageQuery page,@RequestParam(required=false) String scaleId,
            @RequestParam(required=false) String scaleVersionId,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        emotions.requireStudent(id);
        return ApiResponse.success(assessments.list(id,true,page,scaleId,scaleVersionId,from,to));
    }
    @GetMapping("/students/{id}/observations")
    public ApiResponse<?> observations(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid PageQuery page){
        return ApiResponse.success(emotions.observations(actor,id,page));
    }
    @PostMapping("/students/{id}/observations")
    public ApiResponse<?> observe(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Observation input){
        return ApiResponse.success(emotions.observe(actor,id,input));
    }
}
