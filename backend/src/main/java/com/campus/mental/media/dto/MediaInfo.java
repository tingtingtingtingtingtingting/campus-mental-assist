package com.campus.mental.media.dto;

import com.campus.mental.media.MediaPurpose;
import java.time.Instant;

public record MediaInfo(String id, String uploaderAccountId, MediaPurpose purpose, String contentType,
                        long sizeBytes, Long durationMs, Integer width, Integer height, String status,
                        String errorCode, boolean retryable, Instant createdAt) {}
