package com.campus.mental.user.controller;

import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.service.PeopleService;
import com.campus.mental.user.vo.ProfileView;
import com.fasterxml.jackson.databind.JsonNode;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/me")
@Tag(name = "个人资料")
public class MeController {
    private final PeopleService people;
    public MeController(PeopleService people) { this.people = people; }

    @GetMapping
    public ApiResponse<ProfileView> me(@AuthenticationPrincipal AuthPrincipal actor) {
        return ApiResponse.success(people.profile(actor));
    }

    @PatchMapping("/profile")
    public ApiResponse<ProfileView> patch(@AuthenticationPrincipal AuthPrincipal actor, @RequestBody JsonNode input) {
        return ApiResponse.success(people.patchProfile(actor, input));
    }

    @GetMapping("/overview")
    @PreAuthorize("hasRole('STUDENT')")
    public ApiResponse<Overview> overview() {
        return ApiResponse.success(new Overview(0, 0, 0, 0, 0, null, List.of()));
    }

    public record Overview(long assessmentCount, long treePostCount, long bookingCount, long summaryCount,
                           long bookmarkCount, Object latestAssessment, List<String> availableModules) {}
}
