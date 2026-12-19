package com.campus.mental.auth.dto;

import com.campus.mental.auth.dto.AuthRequests.ClientType;
import java.time.Instant;

public record SessionRecord(String id, String accountId, String refreshTokenHash, long credentialVersion,
                            ClientType clientType, Instant expiresAt, Instant revokedAt) {
    public boolean activeAt(Instant now) {
        return revokedAt == null && expiresAt.isAfter(now);
    }
}
