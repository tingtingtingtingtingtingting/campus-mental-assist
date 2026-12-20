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
@RequestMapping("/api/v1/staff")
@PreAuthorize("hasRole('TEACHER')")
public class StaffConsultationController {
    private final ScheduleService schedule;
    private final BookingService bookings;
    private final ArchiveService archives;
    private final FollowUpService followups;
    public StaffConsultationController(ScheduleService schedule,BookingService bookings,ArchiveService archives,FollowUpService followups){
        this.schedule=schedule;this.bookings=bookings;this.archives=archives;this.followups=followups;
    }
    @GetMapping("/slots")
    public ApiResponse<?> slots(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) LocalDate from,
        @RequestParam(required=false) LocalDate to,@RequestParam(required=false) String status){return ApiResponse.success(schedule.staffSlots(actor,page,from,to,status));}
    @PostMapping("/slots")
    public ApiResponse<?> create(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody SlotInput input){return ApiResponse.success(schedule.create(actor,input));}
    @PostMapping("/slots/batch")
    public ApiResponse<?> batch(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody SlotBatch input){return ApiResponse.success(Map.of("items",schedule.createBatch(actor,input.slots())));}
    @PatchMapping("/slots/{id}")
    public ApiResponse<?> patch(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestBody JsonNode input){
        if(!input.path("version").isIntegralNumber())throw new com.campus.mental.common.exception.BusinessException(com.campus.mental.common.exception.ErrorCode.INVALID_ARGUMENT);
        try{
            SlotPatch fields=new SlotPatch(id,input.path("version").asLong(),
                    input.hasNonNull("startAt")?java.time.Instant.parse(input.get("startAt").asText()):null,
                    input.hasNonNull("endAt")?java.time.Instant.parse(input.get("endAt").asText()):null,
                    input.hasNonNull("location")?input.get("location").asText():null,input.hasNonNull("note")?input.get("note").asText():null);
            return ApiResponse.success(schedule.patch(actor,id,fields));
        }catch(java.time.format.DateTimeParseException exception){throw new com.campus.mental.common.exception.BusinessException(com.campus.mental.common.exception.ErrorCode.INVALID_ARGUMENT);}
    }
    @PatchMapping("/slots/batch")
    public ApiResponse<?> patchBatch(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody SlotPatches input){return ApiResponse.success(Map.of("items",schedule.patchBatch(actor,input.items())));}
    @PostMapping("/slots/{id}/close")
    public ApiResponse<?> close(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Action input){return ApiResponse.success(schedule.close(actor,id,input));}
    @GetMapping("/bookings")
    public ApiResponse<?> bookings(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String keyword,
        @RequestParam(required=false) String studentId,@RequestParam(required=false) String status,
        @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(bookings.list(actor,true,keyword,studentId,status,from,to,page));
    }
    @GetMapping("/bookings/{id}")
    public ApiResponse<?> booking(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(bookings.detail(actor,id,true));}
    @GetMapping("/bookings/{id}/shared-artifacts")
    public ApiResponse<?> shared(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(Map.of("items",bookings.detail(actor,id,true).get("sharedArtifacts")));}
    @PostMapping("/bookings/{id}/{action:confirm|decline|cancel|no-show}")
    public ApiResponse<?> act(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody Action input){
        return ApiResponse.success(bookings.act(actor,id,true,action.toUpperCase(Locale.ROOT).replace('-','_'),input));
    }
    @PostMapping("/bookings/{id}/reschedule")
    public ApiResponse<?> propose(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody ProposalInput input){return ApiResponse.success(bookings.propose(actor,id,input));}
    @PostMapping("/bookings/{id}/complete")
    public ApiResponse<?> complete(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Completion input){return ApiResponse.success(bookings.complete(actor,id,input));}

    @GetMapping("/students")
    public ApiResponse<?> students(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String keyword,@RequestParam(required=false) String college){
        return ApiResponse.success(archives.students(actor,keyword,college,page));
    }
    @GetMapping("/students/{id}/archive")
    public ApiResponse<?> archive(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(archives.archive(actor,id));}
    @GetMapping("/students/{id}/consultation-notes")
    public ApiResponse<?> notes(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid PageQuery page){return ApiResponse.success(archives.notes(actor,id,page));}
    @PatchMapping("/consultation-notes/{id}")
    public ApiResponse<?> patchNote(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestBody JsonNode input){return ApiResponse.success(archives.patchNote(actor,id,input));}

    @GetMapping("/follow-up-cases")
    public ApiResponse<?> cases(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String studentId,@RequestParam(required=false) String status){
        return ApiResponse.success(followups.cases(actor,studentId,status,page));
    }
    @PostMapping("/follow-up-cases")
    public ApiResponse<?> newCase(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody NewCase input){return ApiResponse.success(followups.createCase(actor,input));}
    @GetMapping("/follow-up-cases/{id}")
    public ApiResponse<?> caseDetail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(followups.caseDetail(actor,id));}
    @PostMapping("/follow-up-cases/{id}/close")
    public ApiResponse<?> closeCase(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody CloseCase input){return ApiResponse.success(followups.close(actor,id,input));}
    @GetMapping("/followups")
    public ApiResponse<?> tasks(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String caseId,
        @RequestParam(required=false) String studentId,@RequestParam(required=false) String status,@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to){
        return ApiResponse.success(followups.tasks(actor,caseId,studentId,status,from,to,page));
    }
    @GetMapping("/followups/{id}")
    public ApiResponse<?> task(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id){return ApiResponse.success(followups.task(actor,id));}
    @PostMapping("/followups")
    public ApiResponse<?> newTask(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody NewFollowUp input){return ApiResponse.success(followups.createTask(actor,input));}
    @PatchMapping("/followups/{id}")
    public ApiResponse<?> patchTask(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody EditFollowUp input){return ApiResponse.success(followups.patch(actor,id,input));}
    @PostMapping("/followups/{id}/complete")
    public ApiResponse<?> finish(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody FinishFollowUp input){return ApiResponse.success(followups.finish(actor,id,input.version(),"COMPLETED",input.result()));}
    @PostMapping("/followups/{id}/cancel")
    public ApiResponse<?> cancel(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Action input){return ApiResponse.success(followups.finish(actor,id,input.version(),"CANCELLED",input.reason()));}
}
