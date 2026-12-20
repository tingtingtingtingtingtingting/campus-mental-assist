package com.campus.mental.content;

import com.campus.mental.common.api.*;
import com.campus.mental.security.AuthPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import java.util.*;
import static com.campus.mental.content.ContentRequests.*;

@RestController
@Validated
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminTreeController {
    private final TreeService trees;
    private final ReportService reports;
    public AdminTreeController(TreeService trees,ReportService reports){this.trees=trees;this.reports=reports;}

    @GetMapping("/tree-posts")
    public ApiResponse<?> list(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
        @RequestParam(required=false) String tag,@RequestParam(required=false) String keyword,@RequestParam(required=false) String status) {
        return ApiResponse.success(trees.list(actor,page,false,tag,keyword,status));
    }
    @GetMapping("/tree-posts/{id}")
    public ApiResponse<?> detail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id) {
        return ApiResponse.success(trees.detail(actor,id));
    }
    @GetMapping("/tree-posts/{id}/replies")
    public ApiResponse<?> replies(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid PageQuery page,@RequestParam(required=false) String status) {
        return ApiResponse.success(trees.replies(actor,id,status,page));
    }
    @PostMapping("/tree-posts/{id}/{action:hide|restore}")
    public ApiResponse<?> moderatePost(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody Change input) {
        return ApiResponse.success(trees.moderate(actor,id,input,"hide".equals(action),false));
    }
    @PostMapping("/tree-replies/{id}/{action:hide|restore}")
    public ApiResponse<?> moderateReply(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody Change input) {
        return ApiResponse.success(trees.moderate(actor,id,input,"hide".equals(action),true));
    }
    @GetMapping("/content-reports")
    public ApiResponse<?> reports(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String targetType,@RequestParam(required=false) String status,@RequestParam(required=false) String postId) {
        return ApiResponse.success(reports.list(actor,page,targetType,status,null,postId));
    }
    @PostMapping("/content-reports/{id}/resolve")
    public ApiResponse<?> resolve(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Resolve input) {
        return ApiResponse.success(reports.resolve(actor,id,input));
    }
}
