package com.campus.mental.auth.repository;

import com.campus.mental.auth.dto.AuthRequests.ClientType;
import com.campus.mental.auth.dto.SessionRecord;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;

@Repository
public class SessionRepository {
    private final JdbcTemplate jdbc;
    public SessionRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<SessionRecord> findByRefreshHash(String hash) {
        return jdbc.query("SELECT * FROM auth_session WHERE refresh_token_hash=?", this::map, hash).stream().findFirst();
    }

    public Optional<SessionRecord> find(String id, boolean lock) {
        return jdbc.query("SELECT * FROM auth_session WHERE id=?" + (lock ? " FOR UPDATE" : ""),
                this::map, id).stream().findFirst();
    }

    public void insert(SessionRecord session, Instant now) {
        jdbc.update("""
                INSERT INTO auth_session(id,account_id,refresh_token_hash,credential_version,
                  client_type,created_at,expires_at) VALUES(?,?,?,?,?,?,?)
                """, session.id(), session.accountId(), session.refreshTokenHash(), session.credentialVersion(),
                session.clientType().name(), Timestamp.from(now), Timestamp.from(session.expiresAt()));
    }

    public void rotate(String id, String nextHash) {
        jdbc.update("UPDATE auth_session SET refresh_token_hash=? WHERE id=?", nextHash, id);
    }

    public void revoke(String id, Instant now) {
        jdbc.update("UPDATE auth_session SET revoked_at=? WHERE id=? AND revoked_at IS NULL", Timestamp.from(now), id);
    }

    private SessionRecord map(ResultSet rs, int row) throws SQLException {
        Timestamp revoked = rs.getTimestamp("revoked_at");
        return new SessionRecord(rs.getString("id"), rs.getString("account_id"), rs.getString("refresh_token_hash"),
                rs.getLong("credential_version"), ClientType.valueOf(rs.getString("client_type")),
                rs.getTimestamp("expires_at").toInstant(), revoked == null ? null : revoked.toInstant());
    }
}
