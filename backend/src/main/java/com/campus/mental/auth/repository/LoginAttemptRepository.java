package com.campus.mental.auth.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;

@Repository
public class LoginAttemptRepository {
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final int MAX_FAILURES = 5;
    private final JdbcTemplate jdbc;
    public LoginAttemptRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Attempt lock(String key, Instant now) {
        jdbc.update("INSERT IGNORE INTO auth_attempt(account_key,failure_count,window_started_at) VALUES(?,0,?)",
                key, Timestamp.from(now));
        Attempt row = jdbc.queryForObject("SELECT * FROM auth_attempt WHERE account_key=? FOR UPDATE",
                (rs, i) -> {
                    Timestamp blocked = rs.getTimestamp("blocked_until");
                    return new Attempt(rs.getInt("failure_count"), rs.getTimestamp("window_started_at").toInstant(),
                            blocked == null ? null : blocked.toInstant());
                }, key);
        if (row == null) throw new IllegalStateException("Login attempt row missing");
        if (row.startedAt().plus(WINDOW).isBefore(now) && !row.blockedAt(now)) {
            clear(key, now);
            return new Attempt(0, now, null);
        }
        return row;
    }

    public void fail(String key, Attempt row, Instant now) {
        int failures = row.failures() + 1;
        Timestamp blocked = failures >= MAX_FAILURES ? Timestamp.from(now.plus(WINDOW)) : null;
        jdbc.update("UPDATE auth_attempt SET failure_count=?,blocked_until=? WHERE account_key=?",
                failures, blocked, key);
    }

    public void clear(String key, Instant now) {
        jdbc.update("UPDATE auth_attempt SET failure_count=0,window_started_at=?,blocked_until=NULL WHERE account_key=?",
                Timestamp.from(now), key);
    }

    public record Attempt(int failures, Instant startedAt, Instant blockedUntil) {
        public boolean blockedAt(Instant now) { return blockedUntil != null && blockedUntil.isAfter(now); }
    }
}
