package com.campus.mental.user.repository;

import com.campus.mental.common.api.PageResult;
import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.user.Role;
import com.campus.mental.user.dto.PeopleQuery;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.dto.PeopleRequests.TeacherCreate;
import com.campus.mental.user.dto.Person;
import com.campus.mental.user.vo.AdminPersonView;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class PeopleRepository {
    private static final String FROM = """
            FROM account a
            LEFT JOIN student s ON s.account_id = a.id
            LEFT JOIN teacher t ON t.account_id = a.id
            LEFT JOIN admin_profile ap ON ap.account_id = a.id
            """;
    private static final String SELECT = """
            SELECT a.id AS account_id, a.account, a.password_hash, a.role, a.status,
                   a.credential_version, a.version, a.created_at, a.last_login_at,
                   s.id AS student_id, t.id AS teacher_id, COALESCE(s.name,t.name,ap.name) AS name,
                   s.student_number, t.employee_number, s.college, s.grade, s.class_name, s.nickname,
                   COALESCE(s.avatar_media_id,t.avatar_media_id,ap.avatar_media_id) AS avatar_media_id,
                   t.title,t.experience_years,COALESCE(t.contact_phone,ap.contact_phone) AS contact_phone,
                   t.specialties,t.introduction,t.accepting_bookings,t.emergency_receiver
            """ + FROM;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public PeopleRepository(JdbcTemplate jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public Optional<Person> findByAccount(String account) {
        return find("a.account", account);
    }

    public Optional<Person> findByAccountId(String id) {
        return find("a.id", id);
    }

    public Person requireAccount(String id) {
        return findByAccountId(id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    public Person requireStudent(String id) {
        return find("s.id", id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    public Person requireTeacher(String id) {
        return find("t.id", id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
    }

    private Optional<Person> find(String column, String value) {
        return jdbc.query(SELECT + " WHERE " + column + " = ?", this::map, value).stream().findFirst();
    }

    public Person lockAccount(String id) {
        List<String> locked = jdbc.queryForList("SELECT id FROM account WHERE id=? FOR UPDATE", String.class, id);
        if (locked.isEmpty()) throw new BusinessException(ErrorCode.NOT_FOUND);
        return requireAccount(id);
    }

    public PageResult<AdminPersonView> list(Role role, PeopleQuery query) {
        StringBuilder where = new StringBuilder(" WHERE a.role = ?");
        List<Object> args = new ArrayList<>();
        args.add(role.name());
        if (query.getKeyword() != null && !query.getKeyword().isBlank()) {
            where.append(" AND (a.account LIKE ? OR COALESCE(s.name,t.name) LIKE ? OR COALESCE(s.student_number,t.employee_number) LIKE ?)");
            String keyword = "%" + query.getKeyword().trim() + "%";
            args.add(keyword);
            args.add(keyword);
            args.add(keyword);
        }
        appendFilter(where, args, "a.status", query.getStatus());
        if (role == Role.STUDENT) {
            appendFilter(where, args, "s.college", query.getCollege());
            appendFilter(where, args, "s.grade", query.getGrade());
        } else {
            appendFilter(where, args, "t.accepting_bookings", query.getAcceptingBookings());
            appendFilter(where, args, "t.emergency_receiver", query.getEmergencyReceiver());
        }
        Long total = jdbc.queryForObject("SELECT COUNT(*) " + FROM + where, Long.class, args.toArray());
        args.add(query.getPageSize());
        args.add((query.getPage() - 1) * query.getPageSize());
        List<AdminPersonView> items = jdbc.query(SELECT + where + " ORDER BY a.created_at DESC,a.id LIMIT ? OFFSET ?",
                this::map, args.toArray()).stream().map(AdminPersonView::from).toList();
        return new PageResult<>(items, query.getPage(), query.getPageSize(), total == null ? 0 : total);
    }

    private static void appendFilter(StringBuilder where, List<Object> args, String column, Object value) {
        if (value != null && (!(value instanceof String text) || !text.isBlank())) {
            where.append(" AND ").append(column).append(" = ?");
            args.add(value);
        }
    }

    public void insertAccount(String id, String account, String hash, Role role) {
        jdbc.update("INSERT INTO account(id,account,password_hash,role,status,created_at) VALUES (?,?,?,?,?,?)",
                id, account, hash, role.name(), "ACTIVE", Timestamp.from(Instant.now()));
    }

    public void insertStudent(String id, String accountId, StudentCreate input) {
        jdbc.update("""
                INSERT INTO student(id,account_id,name,student_number,college,grade,class_name)
                VALUES (?,?,?,?,?,?,?)
                """, id, accountId, input.name().trim(), input.studentNumber().trim(),
                input.college().trim(), input.grade().trim(), input.className());
    }

    public void insertTeacher(String id, String accountId, TeacherCreate input) {
        jdbc.update("""
                INSERT INTO teacher(id,account_id,name,employee_number,title,experience_years,
                    contact_phone,specialties,introduction,accepting_bookings,emergency_receiver)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)
                """, id, accountId, input.name().trim(), input.employeeNumber().trim(), input.title(),
                input.experienceYears(), input.contactPhone(), encodeSpecialties(input.specialties()),
                input.introduction(), input.acceptingBookings(), input.emergencyReceiver());
    }

    public void insertAdmin(String accountId, String name) {
        jdbc.update("INSERT INTO admin_profile(account_id,name) VALUES (?,?)", accountId, name);
    }

    public void updateProfile(Person person, Map<String, Object> columns) {
        if (columns.isEmpty()) return;
        String table = switch (person.role()) {
            case STUDENT -> "student";
            case TEACHER -> "teacher";
            case ADMIN -> "admin_profile";
        };
        String assignments = String.join(", ", columns.keySet().stream().map(key -> key + " = ?").toList());
        List<Object> values = new ArrayList<>(columns.values());
        values.add(person.accountId());
        jdbc.update("UPDATE " + table + " SET " + assignments + " WHERE account_id=?", values.toArray());
        jdbc.update("UPDATE account SET version=version+1 WHERE id=?", person.accountId());
    }

    public String encodeSpecialties(List<String> specialties) {
        try {
            return json.writeValueAsString(specialties);
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
        }
    }

    public void updateLoginTime(String id, Instant instant) {
        jdbc.update("UPDATE account SET last_login_at=? WHERE id=?", Timestamp.from(instant), id);
    }

    public void updateStatus(String id, String status) {
        jdbc.update("UPDATE account SET status=?,version=version+1 WHERE id=?", status, id);
    }

    public void updatePassword(String id, String hash) {
        jdbc.update("UPDATE account SET password_hash=?, credential_version=credential_version+1,version=version+1 WHERE id=?", hash, id);
    }

    public void revokeSessions(String id, Instant now) {
        jdbc.update("UPDATE auth_session SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL",
                Timestamp.from(now), id);
    }

    public Optional<String> existingStudentNumber(String number) {
        return jdbc.queryForList("SELECT id FROM student WHERE student_number=?", String.class, number).stream().findFirst();
    }

    public long countRole(Role role) {
        Long value = jdbc.queryForObject("SELECT COUNT(*) FROM account WHERE role=?", Long.class, role.name());
        return value == null ? 0 : value;
    }

    private Person map(ResultSet rs, int row) throws SQLException {
        List<String> specialties = List.of();
        String encoded = rs.getString("specialties");
        if (encoded != null) {
            try {
                specialties = json.readValue(encoded, new TypeReference<List<String>>() {});
            } catch (Exception exception) {
                throw new SQLException("Invalid stored specialties", exception);
            }
        }
        Timestamp lastLogin = rs.getTimestamp("last_login_at");
        return new Person(rs.getString("account_id"), rs.getString("account"), rs.getString("password_hash"),
                Role.valueOf(rs.getString("role")), rs.getString("status"), rs.getLong("credential_version"),
                rs.getLong("version"), rs.getTimestamp("created_at").toInstant(),
                lastLogin == null ? null : lastLogin.toInstant(),
                rs.getString("student_id"), rs.getString("teacher_id"), rs.getString("name"),
                rs.getString("student_number"), rs.getString("employee_number"), rs.getString("college"),
                rs.getString("grade"), rs.getString("class_name"), rs.getString("nickname"),
                rs.getString("avatar_media_id"), rs.getString("title"),
                rs.getObject("experience_years", Integer.class), rs.getString("contact_phone"),
                specialties, rs.getString("introduction"), rs.getBoolean("accepting_bookings"),
                rs.getBoolean("emergency_receiver"));
    }
}
