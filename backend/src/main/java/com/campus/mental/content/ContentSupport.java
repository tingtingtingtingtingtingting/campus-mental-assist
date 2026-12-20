package com.campus.mental.content;

import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import org.springframework.stereotype.Service;

import java.util.*;

import static com.campus.mental.content.ContentRepository.*;

@Service
public class ContentSupport {
    private final ContentRepository repo;
    private final AuditService audit;

    public ContentSupport(ContentRepository repo, AuditService audit) {
        this.repo = repo;
        this.audit = audit;
    }

    public void requireMedia(AuthPrincipal actor, String id, String purpose) {
        if (id == null) return;
        if (id.isBlank()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        if (repo.count("SELECT COUNT(*) FROM media WHERE id=? AND uploader_account_id=? AND purpose=? AND status='READY'",
                id, actor.accountId(), purpose) != 1) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
    }

    public void replaceReferences(String type, String target, List<String> ids) {
        repo.update("DELETE FROM media_reference WHERE target_type=? AND target_id=?", type, target);
        for (String id : new LinkedHashSet<>(ids)) {
            repo.update("INSERT INTO media_reference(id,media_id,target_type,target_id) VALUES(?,?,?,?)",
                    id(), id, type, target);
        }
    }

    public void decorateInteraction(Map<String, Object> row, String type, String studentId) {
        String target = (String) row.get("id");
        row.put("likeCount", interactionCount(type, target, "LIKE"));
        row.put("bookmarkCount", interactionCount(type, target, "BOOKMARK"));
        if (studentId != null) {
            row.put("liked", hasInteraction(type, target, studentId, "LIKE"));
            row.put("bookmarked", hasInteraction(type, target, studentId, "BOOKMARK"));
        }
    }

    public void interact(String type, String target, String student, String kind, boolean enabled) {
        if (enabled) {
            repo.update("""
                    INSERT INTO content_interaction(id,student_id,target_type,target_id,kind,created_at)
                    VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE id=id
                    """, id(), student, type, target, kind, now());
        } else {
            repo.update("DELETE FROM content_interaction WHERE student_id=? AND target_type=? AND target_id=? AND kind=?",
                    student, type, target, kind);
        }
    }

    public Map<String,Object> interaction(String type, String target, String student) {
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("id", target);
        decorateInteraction(result, type, student);
        result.remove("id");
        return result;
    }

    private long interactionCount(String type, String target, String kind) {
        return repo.count("SELECT COUNT(*) FROM content_interaction WHERE target_type=? AND target_id=? AND kind=?",
                type, target, kind);
    }

    private boolean hasInteraction(String type, String target, String student, String kind) {
        return repo.count("SELECT COUNT(*) FROM content_interaction WHERE target_type=? AND target_id=? AND student_id=? AND kind=?",
                type, target, student, kind) > 0;
    }

    public void moderate(AuthPrincipal actor, String table, String type, String target,
                         Long version, String next, String reason, String reportId) {
        requireReason(reason);
        String previous = (String) repo.one("SELECT status FROM " + table + " WHERE id=? FOR UPDATE", target).get("status");
        if ("DELETED".equals(previous) || next.equals(previous)) throw new BusinessException(ErrorCode.INVALID_STATE);
        if (reportId != null) {
            repo.one("SELECT id FROM content_report WHERE id=? AND target_type=? AND target_id=?", reportId,type,target);
        }
        repo.versionedUpdate("UPDATE " + table + " SET status=?,visibility_reason=?,updated_at=?,version=version+1 WHERE id=? AND version=?",
                next, reason, now(), target, version);
        logModeration(actor,type,target,reportId,next.equals("HIDDEN") ? "HIDE" : next.equals("VISIBLE") ? "RESTORE" : "DELETE",reason);
    }

    public void logModeration(AuthPrincipal actor, String type, String target, String reportId, String action, String reason) {
        repo.update("INSERT INTO moderation_action(id,target_type,target_id,report_id,actor_account_id,action,reason,created_at) VALUES(?,?,?,?,?,?,?,?)",
                id(),type,target,reportId,actor.accountId(),action,reason,now());
        audit.record(actor,action,type,target,reason,"SUCCESS");
    }

    public static void requireReason(String reason) {
        if (reason == null || reason.isBlank()) throw new BusinessException(ErrorCode.INVALID_ARGUMENT,"请填写处理原因",null);
    }
}
