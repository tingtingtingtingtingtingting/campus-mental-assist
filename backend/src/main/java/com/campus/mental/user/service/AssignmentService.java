package com.campus.mental.user.service;

import com.campus.mental.common.api.PageQuery;
import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.audit.AuditService;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.dto.PeopleRequests.AssignmentCreate;
import com.campus.mental.user.dto.PeopleRequests.AssignmentEnd;
import com.campus.mental.user.dto.Person;
import com.campus.mental.user.repository.PeopleRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class AssignmentService {
    private final JdbcTemplate jdbc;
    private final PeopleRepository people;
    private final AuditService audit;
    public AssignmentService(JdbcTemplate jdbc, PeopleRepository people, AuditService audit) {
        this.jdbc = jdbc;
        this.people = people;
        this.audit = audit;
    }

    public PageResult<AssignmentView> list(String studentId, String teacherId, Boolean active, PageQuery page) {
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (studentId != null) { where.append(" AND student_id=?"); args.add(studentId); }
        if (teacherId != null) { where.append(" AND teacher_id=?"); args.add(teacherId); }
        if (active != null) where.append(active ? " AND ended_at IS NULL" : " AND ended_at IS NOT NULL");
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM student_assignment" + where, Long.class, args.toArray());
        args.add(page.getPageSize());
        args.add((page.getPage() - 1) * page.getPageSize());
        List<AssignmentView> items = jdbc.query("SELECT * FROM student_assignment" + where +
                " ORDER BY assigned_at DESC,id LIMIT ? OFFSET ?", this::map, args.toArray());
        return new PageResult<>(items, page.getPage(), page.getPageSize(), total == null ? 0 : total);
    }

    @Transactional
    public AssignmentView assign(AuthPrincipal actor, AssignmentCreate input) {
        Person student = people.requireStudent(input.studentId());
        Person teacher = people.requireTeacher(input.teacherId());
        // Lock the same stable account rows in a consistent order.
        List.of(student.accountId(), teacher.accountId()).stream().sorted().forEach(people::lockAccount);
        if (!"ACTIVE".equals(people.requireAccount(student.accountId()).status())
                || !"ACTIVE".equals(people.requireAccount(teacher.accountId()).status())) {
            throw new BusinessException(ErrorCode.INVALID_STATE, "学生或教师账号已停用", null);
        }
        Optional<AssignmentView> current = jdbc.query("SELECT * FROM student_assignment WHERE active_student_id=? FOR UPDATE",
                this::map, student.studentId()).stream().findFirst();
        if (current.isPresent() && current.get().teacherId().equals(teacher.teacherId())) return current.get();
        Instant now = Instant.now();
        current.ifPresent(old -> close(old.id(), input.reason(), now));
        String id = UUID.randomUUID().toString();
        jdbc.update("""
                INSERT INTO student_assignment(id,student_id,teacher_id,assigned_by_account_id,assigned_at,
                  active_student_id,reason) VALUES(?,?,?,?,?,?,?)
                """, id, student.studentId(), teacher.teacherId(), actor.accountId(), Timestamp.from(now),
                student.studentId(), input.reason().trim());
        audit.record(actor, "ASSIGN_STUDENT", "STUDENT_ASSIGNMENT", id, input.reason().trim(), "SUCCESS");
        return require(id, false);
    }

    @Transactional
    public AssignmentView end(AuthPrincipal actor, String id, AssignmentEnd input) {
        AssignmentView existing = require(id, false);
        people.lockAccount(people.requireStudent(existing.studentId()).accountId());
        AssignmentView assignment = require(id, true);
        if (assignment.version() != input.version()) throw new BusinessException(ErrorCode.VERSION_CONFLICT);
        if (assignment.endedAt() != null) throw new BusinessException(ErrorCode.INVALID_STATE);
        close(id, input.reason(), Instant.now());
        audit.record(actor, "END_ASSIGNMENT", "STUDENT_ASSIGNMENT", id, input.reason().trim(), "SUCCESS");
        return require(id, false);
    }

    private void close(String id, String reason, Instant now) {
        jdbc.update("UPDATE student_assignment SET ended_at=?,active_student_id=NULL,end_reason=?,version=version+1 WHERE id=?",
                Timestamp.from(now), reason.trim(), id);
    }

    private AssignmentView require(String id, boolean lock) {
        return jdbc.query("SELECT * FROM student_assignment WHERE id=?" + (lock ? " FOR UPDATE" : ""),
                this::map, id).stream().findFirst().orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    private AssignmentView map(ResultSet rs, int row) throws SQLException {
        Timestamp ended = rs.getTimestamp("ended_at");
        return new AssignmentView(rs.getString("id"), rs.getString("student_id"), rs.getString("teacher_id"),
                rs.getTimestamp("assigned_at").toInstant(), rs.getString("assigned_by_account_id"),
                ended == null ? null : ended.toInstant(), rs.getString("reason"), rs.getString("end_reason"),
                rs.getLong("version"));
    }

    public record AssignmentView(String id, String studentId, String teacherId, Instant assignedAt,
                                 String assignedByAccountId, Instant endedAt, String reason, String endReason,
                                 long version) {}
}
