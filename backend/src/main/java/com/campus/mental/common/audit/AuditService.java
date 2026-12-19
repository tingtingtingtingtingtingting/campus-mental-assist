package com.campus.mental.common.audit;

import com.campus.mental.common.web.RequestIdFilter;
import com.campus.mental.security.AuthPrincipal;
import org.slf4j.MDC;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

@Service
public class AuditService {
    private final JdbcTemplate jdbc;
    public AuditService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void record(AuthPrincipal actor, String action, String targetType, String targetId,
                       String purpose, String result) {
        String requestId = MDC.get(RequestIdFilter.MDC_KEY);
        jdbc.update("""
                INSERT INTO audit_log(id, actor_account_id, role, action, target_type, target_id,
                    purpose, request_id, result, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID().toString(), actor == null ? null : actor.accountId(),
                actor == null ? null : actor.role().name(), action, targetType, targetId, purpose,
                requestId == null ? UUID.randomUUID().toString() : requestId, result, Timestamp.from(Instant.now()));
    }
}
