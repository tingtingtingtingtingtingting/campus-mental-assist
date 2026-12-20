package com.campus.mental.media.repository;

import com.campus.mental.media.MediaPurpose;
import com.campus.mental.media.dto.MediaInfo;
import com.campus.mental.media.dto.MediaRow;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.Optional;

@Repository
public class MediaRepository {
    private final JdbcTemplate jdbc;
    public MediaRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<MediaRow> find(String id, boolean lock) {
        return jdbc.query("SELECT * FROM media WHERE id=?" + (lock ? " FOR UPDATE" : ""),
                this::map, id).stream().findFirst();
    }

    public void insert(MediaRow row) {
        MediaInfo m = row.info();
        jdbc.update("""
                INSERT INTO media(id,uploader_account_id,purpose,content_type,size_bytes,duration_ms,width,height,
                  status,error_code,retryable,storage_key,checksum,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, m.id(), m.uploaderAccountId(), m.purpose().name(), m.contentType(), m.sizeBytes(),
                m.durationMs(), m.width(), m.height(), m.status(), m.errorCode(), m.retryable(),
                row.storageKey(), row.checksum(), Timestamp.from(m.createdAt()));
    }

    public boolean linkedAvatar(String id) {
        Long count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM account a
                LEFT JOIN student s ON s.account_id=a.id
                LEFT JOIN teacher t ON t.account_id=a.id
                LEFT JOIN admin_profile ap ON ap.account_id=a.id
                WHERE a.status='ACTIVE' AND COALESCE(s.avatar_media_id,t.avatar_media_id,ap.avatar_media_id)=?
                """, Long.class, id);
        return count != null && count > 0;
    }

    public boolean linkedContent(String id, MediaPurpose purpose, boolean moderation) {
        String sql = switch (purpose) {
            case ARTICLE_IMAGE -> "SELECT COUNT(*) FROM article WHERE cover_media_id=? AND status='PUBLISHED'";
            case TREE_IMAGE -> "SELECT COUNT(*) FROM tree_post_media m JOIN tree_post p ON p.id=m.post_id WHERE m.media_id=?"
                    + (moderation ? "" : " AND p.status='VISIBLE'");
            default -> null;
        };
        return sql != null && jdbc.queryForObject(sql, Long.class, id) > 0;
    }

    public boolean referenced(String id) {
        Long count = jdbc.queryForObject("""
                SELECT (SELECT COUNT(*) FROM student WHERE avatar_media_id=?)
                    +(SELECT COUNT(*) FROM teacher WHERE avatar_media_id=?)
                    +(SELECT COUNT(*) FROM admin_profile WHERE avatar_media_id=?)
                    +(SELECT COUNT(*) FROM media_reference WHERE media_id=?)
                """, Long.class, id, id, id, id);
        return count != null && count > 0;
    }

    public void markReady(String id, String contentType, long sizeBytes, Long durationMs, Integer width, Integer height) {
        jdbc.update("UPDATE media SET status='READY',content_type=?,size_bytes=?,duration_ms=?,width=?,height=?,error_code=NULL,retryable=FALSE WHERE id=?",
                contentType, sizeBytes, durationMs, width, height, id);
    }

    public void delete(String id) {
        jdbc.update("DELETE FROM media WHERE id=?", id);
    }

    private MediaRow map(ResultSet rs, int i) throws SQLException {
        MediaInfo info = new MediaInfo(rs.getString("id"), rs.getString("uploader_account_id"),
                MediaPurpose.valueOf(rs.getString("purpose")), rs.getString("content_type"), rs.getLong("size_bytes"),
                rs.getObject("duration_ms", Long.class), rs.getObject("width", Integer.class),
                rs.getObject("height", Integer.class), rs.getString("status"),
                rs.getString("error_code"), rs.getBoolean("retryable"), rs.getTimestamp("created_at").toInstant());
        return new MediaRow(info, rs.getString("storage_key"), rs.getString("checksum"));
    }
}
