package com.campus.mental.consultation;

import com.campus.mental.common.api.*;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.*;
import static com.campus.mental.consultation.ConsultationRequests.*;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasRole('STUDENT')")
public class StudentConsultationController {
    private final ScheduleService schedule;
    private final BookingService bookings;
    private final SharingService sharing;
    public StudentConsultationController(ScheduleService schedule,BookingService bookings,SharingService sharing){
        this.schedule=schedule;this.bookings=bookings;this.sharing=sharing;
    }
    @GetMapping("/teachers")
    public ApiResponse<?> teachers(@Valid PageQuery page,@RequestParam(required=false) String keyword,@RequestParam(required=false) String specialty){
        return ApiResponse.success(schedule.teachers(page,keyword,specialty));
    }
    @GetMapping("/teachers/{id}/slots")
    public ApiResponse<?> slots(@PathVariable String id,@RequestParam LocalDate from,@RequestParam LocalDate to){
        return ApiResponse.success(Map.of("items",schedule.publicSlots(id,from,to)));
    }
    @PostMapping("/me/bookings")
    public ApiResponse<?> create(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody BookingInput input,@RequestHeader(value="Idempotency-Key",required=false) String key){
        return ApiResponse.success(bookings.create(actor,input,key));
    }
    @GetMapping("/me/bookings")
    public ApiResponse<?> list(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String status,
        @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(bookings.list(actor,false,null,null,status,from,to,page));
    }
    @GetMapping("/me/bookings/{id}")
    public ApiResponse<?> detail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(bookings.detail(actor,id,false));}
    @PostMapping("/me/bookings/{id}/cancel")
    public ApiResponse<?> cancel(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Action input){return ApiResponse.success(bookings.act(actor,id,false,"CANCEL",input));}
    @PostMapping("/me/bookings/{id}/reschedule-response")
    public ApiResponse<?> respond(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody ProposalResponse input){return ApiResponse.success(bookings.respond(actor,id,input));}
    @PostMapping("/me/bookings/{id}/rating")
    public ApiResponse<?> rate(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Rating input){return ApiResponse.success(bookings.rate(actor,id,input));}
    @GetMapping("/me/sharing-consents")
    public ApiResponse<?> consents(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String bookingId){return ApiResponse.success(sharing.consents(actor,bookingId,page));}
    @PostMapping("/me/sharing-consents/{id}/revoke")
    public ApiResponse<?> revoke(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Action input){return ApiResponse.success(sharing.revoke(actor,id,input));}
    @GetMapping("/me/ai-summaries")
    public ApiResponse<?> summaries(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page){return ApiResponse.success(sharing.summaries(actor,page));}
    @GetMapping("/me/ai-summaries/{id}")
    public ApiResponse<?> summary(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(sharing.summary(actor,id));}

    @DeleteMapping("/me/ai-summaries/{id}")
    public ApiResponse<?> deleteSummary(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        sharing.deleteSummary(actor, id);
        return ApiResponse.success(null);
    }
}
