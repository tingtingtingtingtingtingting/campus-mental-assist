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
@RequestMapping("/api/v1")
@PreAuthorize("hasRole('STUDENT')")
public class StudentPsychologyController {
    private final ScaleService scales;
    private final AssessmentService assessments;
    private final MoodService moods;
    private final EmotionService emotions;
    public StudentPsychologyController(ScaleService scales,AssessmentService assessments,MoodService moods,EmotionService emotions){
        this.scales=scales;this.assessments=assessments;this.moods=moods;this.emotions=emotions;
    }
    @GetMapping("/scales")
    public ApiResponse<?> scales(@Valid PageQuery page,@RequestParam(required=false) String category,@RequestParam(required=false) String keyword){
        return ApiResponse.success(scales.list(false,page,category,null,keyword));
    }
    @GetMapping("/scales/{id}")
    public ApiResponse<?> scale(@PathVariable String id){return ApiResponse.success(scales.publishedDetail(id));}
    @GetMapping("/me/assessment-recommendation")
    public ApiResponse<?> recommendation(@AuthenticationPrincipal AuthPrincipal actor){return ApiResponse.success(assessments.recommendation(actor.studentId()));}
    @PostMapping("/me/assessments")
    public ApiResponse<?> submit(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody Submission input,@RequestHeader("Idempotency-Key") String key){
        return ApiResponse.success(assessments.submit(actor,input,key));
    }
    @GetMapping("/me/assessments")
    public ApiResponse<?> assessments(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
            @RequestParam(required=false) String scaleId,@RequestParam(required=false) String scaleVersionId,
            @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(assessments.list(actor.studentId(),false,page,scaleId,scaleVersionId,from,to));
    }
    @GetMapping("/me/assessments/{id}")
    public ApiResponse<?> report(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(assessments.report(actor.studentId(),id));}
    @GetMapping("/me/mood-reports")
    public ApiResponse<?> moods(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(moods.list(actor.studentId(),from,to,page));
    }
    @GetMapping("/me/mood-reports/{date}")
    public ApiResponse<?> mood(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable LocalDate date){return ApiResponse.success(moods.get(actor.studentId(),date));}
    @PutMapping("/me/mood-reports/{date}")
    public ApiResponse<?> complete(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable LocalDate date,@Valid @RequestBody MoodInput input){return ApiResponse.success(moods.complete(actor,date,input));}
    @PatchMapping("/me/mood-reports/{date}/mood")
    public ApiResponse<?> quick(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable LocalDate date,@Valid @RequestBody MoodOnly input){return ApiResponse.success(moods.quick(actor,date,input));}
    @GetMapping("/me/emotion-records")
    public ApiResponse<?> records(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
            @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.records(actor.studentId(),false,from,to,source,page));
    }
    @GetMapping("/me/emotion-trend")
    public ApiResponse<?> trend(@AuthenticationPrincipal AuthPrincipal actor,@RequestParam LocalDate from,@RequestParam LocalDate to,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.trend(actor.studentId(),false,from,to,source));
    }
    @GetMapping("/me/emotion-calendar")
    public ApiResponse<?> calendar(@AuthenticationPrincipal AuthPrincipal actor,@RequestParam YearMonth month,@RequestParam(required=false) List<String> source){
        return ApiResponse.success(emotions.calendar(actor.studentId(),false,month,source));
    }
}
