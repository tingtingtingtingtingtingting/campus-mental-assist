package com.campus.mental.media.controller;

import com.campus.mental.common.api.ApiResponse;
import com.campus.mental.media.MediaPurpose;
import com.campus.mental.media.dto.MediaInfo;
import com.campus.mental.media.dto.MediaRow;
import com.campus.mental.media.service.MediaService;
import com.campus.mental.security.AuthPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "受控文件")
public class MediaController {
    private final MediaService media;
    public MediaController(MediaService media) { this.media = media; }

    @PostMapping(value = "/media", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<MediaInfo> upload(@AuthenticationPrincipal AuthPrincipal actor,
                                         @RequestParam("file") MultipartFile file,
                                         @RequestParam MediaPurpose purpose) {
        return ApiResponse.success(media.upload(actor, file, purpose));
    }

    @GetMapping("/media/{id}")
    public ApiResponse<MediaInfo> info(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        return ApiResponse.success(media.info(actor, id));
    }

    @GetMapping("/media/{id}/access")
    public ApiResponse<MediaService.MediaAccess> access(@AuthenticationPrincipal AuthPrincipal actor,
                                                        @PathVariable String id) {
        return ApiResponse.success(media.access(actor, id));
    }

    @GetMapping("/media-content/{id}")
    public ResponseEntity<Resource> download(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id,
                                             @RequestParam String ticket) {
        MediaRow row = media.download(actor, id, ticket);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(row.info().contentType()))
                .contentLength(row.info().sizeBytes())
                .body(new FileSystemResource(media.path(row.storageKey())));
    }

    @PostMapping("/media/{id}/retry")
    public ApiResponse<MediaInfo> retry(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        return ApiResponse.success(media.retry(actor, id));
    }

    @DeleteMapping("/media/{id}")
    public ApiResponse<Void> delete(@AuthenticationPrincipal AuthPrincipal actor, @PathVariable String id) {
        media.delete(actor, id);
        return ApiResponse.success(null);
    }
}
