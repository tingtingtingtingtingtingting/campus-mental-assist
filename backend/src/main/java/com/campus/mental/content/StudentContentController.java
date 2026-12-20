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
@RequestMapping("/api/v1")
@PreAuthorize("hasRole('STUDENT')")
public class StudentContentController {
    private final ArticleService articles;
    private final TreeService trees;
    private final ReportService reports;

    public StudentContentController(ArticleService articles,TreeService trees,ReportService reports) {
        this.articles=articles;
        this.trees=trees;
        this.reports=reports;
    }

    @GetMapping("/articles")
    public ApiResponse<?> articles(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,
            @RequestParam(required=false) String type,@RequestParam(required=false) String category,
            @RequestParam(required=false) String tag,@RequestParam(required=false) String keyword,
            @RequestParam(required=false) String sort,@RequestParam(required=false) Boolean featured) {
        return ApiResponse.success(articles.list(actor,false,page,type,category,tag,keyword,null,sort,featured));
    }
    @GetMapping("/articles/featured")
    public ApiResponse<?> featured(@RequestParam(required=false) String type,@RequestParam(defaultValue="5") @Min(1) @Max(20) int limit) {
        return ApiResponse.success(Map.of("items",articles.featured(type,limit)));
    }
    @GetMapping("/articles/{id}")
    public ApiResponse<?> article(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id) {
        return ApiResponse.success(articles.detail(actor,id,false));
    }
    @GetMapping("/articles/{id}/related")
    public ApiResponse<?> related(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestParam(defaultValue="3") @Min(1) @Max(10) int limit) {
        return ApiResponse.success(Map.of("items",articles.related(actor,id,limit)));
    }
    @PostMapping("/articles/{id}/views")
    public ApiResponse<?> view(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody ViewInput input) {
        return ApiResponse.success(articles.view(actor,id,input));
    }
    @GetMapping("/articles/{id}/comments")
    public ApiResponse<?> comments(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid PageQuery page) {
        return ApiResponse.success(articles.comments(actor,id,false,null,page));
    }
    @PostMapping("/articles/{id}/comments")
    public ApiResponse<?> comment(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody CommentInput input) {
        return ApiResponse.success(articles.comment(actor,id,input));
    }
    @DeleteMapping("/article-comments/{id}")
    public ApiResponse<?> deleteComment(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestParam @Positive long version) {
        articles.deleteComment(actor,id,version);return ApiResponse.success(null);
    }
    @RequestMapping(value="/articles/{id}/{kind:like|bookmark}",method={RequestMethod.PUT,RequestMethod.DELETE})
    public ApiResponse<?> articleInteraction(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String kind,jakarta.servlet.http.HttpServletRequest request) {
        return ApiResponse.success(articles.interact(actor,id,kind.toUpperCase(Locale.ROOT),"PUT".equals(request.getMethod())));
    }
    @GetMapping("/tree-posts")
    public ApiResponse<?> trees(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String tag,@RequestParam(required=false) String keyword) {
        return ApiResponse.success(trees.list(actor,page,false,tag,keyword,null));
    }
    @GetMapping("/me/tree-posts")
    public ApiResponse<?> myTrees(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page) {
        return ApiResponse.success(trees.list(actor,page,true,null,null,null));
    }
    @PostMapping("/tree-posts")
    public ApiResponse<?> createTree(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody TreeInput input) {
        return ApiResponse.success(trees.create(actor,input));
    }
    @GetMapping("/tree-posts/{id}")
    public ApiResponse<?> tree(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id) {
        return ApiResponse.success(trees.detail(actor,id));
    }
    @PatchMapping("/tree-posts/{id}")
    public ApiResponse<?> editTree(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestBody JsonNode input) {
        return ApiResponse.success(trees.edit(actor,id,input));
    }
    @DeleteMapping("/tree-posts/{id}")
    public ApiResponse<?> deleteTree(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestParam @Positive long version) {
        trees.delete(actor,id,version);return ApiResponse.success(null);
    }
    @GetMapping("/tree-posts/{id}/replies")
    public ApiResponse<?> replies(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid PageQuery page) {
        return ApiResponse.success(trees.replies(actor,id,null,page));
    }
    @PostMapping("/tree-posts/{id}/replies")
    public ApiResponse<?> reply(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@Valid @RequestBody CommentInput input) {
        return ApiResponse.success(trees.reply(actor,id,input));
    }
    @DeleteMapping("/tree-replies/{id}")
    public ApiResponse<?> deleteReply(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@RequestParam @Positive long version) {
        trees.deleteReply(actor,id,version);return ApiResponse.success(null);
    }
    @RequestMapping(value="/tree-posts/{id}/{kind:like|bookmark}",method={RequestMethod.PUT,RequestMethod.DELETE})
    public ApiResponse<?> treeInteraction(@AuthenticationPrincipal AuthPrincipal actor,@PathVariable String id,@PathVariable String kind,jakarta.servlet.http.HttpServletRequest request) {
        return ApiResponse.success(trees.interact(actor,id,kind.toUpperCase(Locale.ROOT),"PUT".equals(request.getMethod())));
    }
    @PostMapping("/content-reports")
    public ApiResponse<?> report(@AuthenticationPrincipal AuthPrincipal actor,@Valid @RequestBody ReportInput input) {
        return ApiResponse.success(reports.create(actor,input));
    }
    @GetMapping("/me/bookmarks")
    public ApiResponse<?> bookmarks(@AuthenticationPrincipal AuthPrincipal actor,@Valid PageQuery page,@RequestParam(required=false) String type) {
        return ApiResponse.success(reports.bookmarks(actor,page,type));
    }
}
