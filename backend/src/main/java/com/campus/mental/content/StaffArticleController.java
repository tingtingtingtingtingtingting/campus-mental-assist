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
@RequestMapping("/api/v1/staff")
@PreAuthorize("hasRole('TEACHER')")
public class StaffArticleController {
    private final ArticleService articles;
    private final ReportService reports;
    public StaffArticleController(ArticleService articles,ReportService reports){this.articles=articles;this.reports=reports;}

    @GetMapping("/articles")
    public ApiResponse<?> list(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
        @RequestParam(required=false) String type,@RequestParam(required=false) String category,
        @RequestParam(required=false) String keyword,@RequestParam(required=false) String status,@RequestParam(required=false) String sort) {
        return ApiResponse.success(articles.list(actor,true,page,type,category,null,keyword,status,sort,null));
    }
    @PostMapping("/articles")
    public ApiResponse<?> create(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody ArticleInput input) {
        return ApiResponse.success(articles.create(actor,input));
    }
    @GetMapping("/articles/{id}")
    public ApiResponse<?> detail(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id) {
        return ApiResponse.success(articles.detail(actor,id,true));
    }
    @PatchMapping("/articles/{id}")
    public ApiResponse<?> edit(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestBody JsonNode input) {
        return ApiResponse.success(articles.edit(actor,id,input));
    }
    @PostMapping("/articles/{id}/{action:publish|offline}")
    public ApiResponse<?> status(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody Change input) {
        return ApiResponse.success(articles.changeStatus(actor,id,input,"publish".equals(action)));
    }
    @GetMapping("/articles/{id}/comments")
    public ApiResponse<?> comments(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestParam(required=false) String status,@Valid PageQuery page) {
        return ApiResponse.success(articles.comments(actor,id,true,status,page));
    }
    @PostMapping("/article-comments/{id}/{action:hide|restore}")
    public ApiResponse<?> moderate(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String action,@Valid @RequestBody Change input) {
        return ApiResponse.success(articles.moderateComment(actor,id,input,"hide".equals(action)));
    }
    @GetMapping("/article-content-reports")
    public ApiResponse<?> reports(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String articleId,@RequestParam(required=false) String status) {
        return ApiResponse.success(reports.list(actor,page,null,status,articleId,null));
    }
    @PostMapping("/article-content-reports/{id}/resolve")
    public ApiResponse<?> resolve(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody Resolve input) {
        return ApiResponse.success(reports.resolve(actor,id,input));
    }
}
