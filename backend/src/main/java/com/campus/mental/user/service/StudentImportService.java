package com.campus.mental.user.service;

import com.campus.mental.common.exception.BusinessException;
import com.campus.mental.common.exception.ErrorCode;
import com.campus.mental.common.security.Passwords;
import com.campus.mental.common.security.Secrets;
import com.campus.mental.security.AuthPrincipal;
import com.campus.mental.user.dto.PeopleRequests.StudentCreate;
import com.campus.mental.user.repository.PeopleRepository;
import jakarta.validation.Validator;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@Service
public class StudentImportService {
    private static final String OPERATION = "POST:/admin/students/import";
    private static final List<String> HEADERS = List.of("account", "initialPassword", "name", "studentNumber",
            "college", "grade", "className");
    private static final int MAX_ROWS = 500;
    private final PeopleService service;
    private final PeopleRepository people;
    private final Validator validator;
    private final JdbcTemplate jdbc;

    public StudentImportService(PeopleService service, PeopleRepository people, Validator validator, JdbcTemplate jdbc) {
        this.service = service;
        this.people = people;
        this.validator = validator;
        this.jdbc = jdbc;
    }

    public enum Mode { VALIDATE, COMMIT }
    public record ImportError(int row, String field, String message) {}
    public record ImportResult(int total, int successCount, int failureCount, int validCount,
                               boolean committed, List<ImportError> errors) {}
    private record InputRow(int row, StudentCreate input) {}

    @Transactional
    public ImportResult importStudents(AuthPrincipal actor, MultipartFile file, Mode mode, String key) {
        if (file.isEmpty() || file.getSize() > 2L * 1024 * 1024) throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "请上传不超过 2MB 的 CSV 或 XLSX", null);
        byte[] bytes;
        try { bytes = file.getBytes(); }
        catch (Exception exception) { throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "无法读取文件", null); }

        String requestHash = Secrets.sha256(Base64.getEncoder().encodeToString(bytes));
        if (mode == Mode.COMMIT) {
            if (key == null || key.isBlank() || key.length() > 128) {
                throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "提交导入需要 Idempotency-Key", null);
            }
            ImportResult replay = existing(actor, key, requestHash, false);
            if (replay != null) return replay;
        }

        List<InputRow> rows = parse(file.getOriginalFilename(), bytes);
        List<ImportError> errors = validate(rows);
        int failed = (int) errors.stream().map(ImportError::row).distinct().count();
        if (mode == Mode.COMMIT && !errors.isEmpty()) {
            ImportResult replay = existing(actor, key, requestHash, false);
            if (replay != null) return replay;
        }
        if (mode == Mode.VALIDATE || !errors.isEmpty()) {
            return new ImportResult(rows.size(), 0, failed, rows.size() - failed, false, errors);
        }

        Instant now = Instant.now();
        try {
            jdbc.update("""
                    INSERT INTO idempotency_record(id,account_id,operation,idempotency_key,request_hash,status,
                      created_at,updated_at,expires_at) VALUES(?,?,?,?,?,'PROCESSING',?,?,?)
                    """, UUID.randomUUID().toString(), actor.accountId(), OPERATION, key, requestHash,
                    Timestamp.from(now), Timestamp.from(now), Timestamp.from(now.plusSeconds(86400)));
        } catch (DuplicateKeyException exception) {
            ImportResult replay = existing(actor, key, requestHash, true);
            if (replay != null) return replay;
            throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
        }
        for (InputRow row : rows) service.createStudent(actor, row.input());
        jdbc.update("""
                UPDATE idempotency_record SET status='SUCCEEDED',resource_type='STUDENT_IMPORT',
                  resource_id=?,updated_at=?,version=version+1 WHERE account_id=? AND operation=? AND idempotency_key=?
                """, Integer.toString(rows.size()), Timestamp.from(Instant.now()), actor.accountId(), OPERATION, key);
        return new ImportResult(rows.size(), rows.size(), 0, rows.size(), true, List.of());
    }

    private ImportResult existing(AuthPrincipal actor, String key, String hash, boolean lock) {
        var records = jdbc.queryForList("""
                SELECT request_hash,status,resource_id FROM idempotency_record
                WHERE account_id=? AND operation=? AND idempotency_key=?
                """ + (lock ? " FOR UPDATE" : ""), actor.accountId(), OPERATION, key);
        if (records.isEmpty()) return null;
        var row = records.getFirst();
        if (!hash.equals(row.get("request_hash")) || !"SUCCEEDED".equals(row.get("status"))) {
            throw new BusinessException(ErrorCode.IDEMPOTENCY_CONFLICT);
        }
        int count = Integer.parseInt((String) row.get("resource_id"));
        return new ImportResult(count, count, 0, count, true, List.of());
    }

    private List<ImportError> validate(List<InputRow> rows) {
        List<ImportError> errors = new ArrayList<>();
        Set<String> accounts = new HashSet<>();
        Set<String> numbers = new HashSet<>();
        for (InputRow row : rows) {
            StudentCreate input = row.input();
            validator.validate(input).forEach(error -> errors.add(new ImportError(row.row(),
                    error.getPropertyPath().toString(), error.getMessage())));
            try { Passwords.validateNew(input.initialPassword()); }
            catch (BusinessException exception) { errors.add(new ImportError(row.row(), "initialPassword", "密码须为 8–72 个 UTF-8 字节")); }
            if (!accounts.add(input.account()) || people.findByAccount(input.account()).isPresent()) {
                errors.add(new ImportError(row.row(), "account", "账号已存在或文件内重复"));
            }
            if (!numbers.add(input.studentNumber()) || people.existingStudentNumber(input.studentNumber()).isPresent()) {
                errors.add(new ImportError(row.row(), "studentNumber", "学号已存在或文件内重复"));
            }
        }
        return errors;
    }

    private List<InputRow> parse(String filename, byte[] bytes) {
        try {
            List<InputRow> rows = filename != null && filename.toLowerCase(Locale.ROOT).endsWith(".xlsx")
                    ? parseExcel(bytes) : parseCsv(bytes);
            if (rows.isEmpty() || rows.size() > MAX_ROWS) {
                throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "每次导入需要 1–500 行学生数据", null);
            }
            return rows;
        } catch (BusinessException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "导入文件格式错误，请检查表头及内容", null);
        }
    }

    private List<InputRow> parseCsv(byte[] bytes) throws Exception {
        String text = new String(bytes, StandardCharsets.UTF_8);
        if (text.startsWith("\ufeff")) text = text.substring(1);
        List<InputRow> rows = new ArrayList<>();
        try (CSVParser parser = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true)
                .get().parse(new StringReader(text))) {
            validateHeaders(parser.getHeaderNames());
            for (var row : parser) {
                if (rows.size() >= MAX_ROWS) throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "最多导入 500 行", null);
                rows.add(input((int) row.getRecordNumber() + 1, HEADERS.stream()
                        .map(header -> row.isMapped(header) ? row.get(header) : "").toList()));
            }
        }
        return rows;
    }

    private List<InputRow> parseExcel(byte[] bytes) throws Exception {
        List<InputRow> rows = new ArrayList<>();
        try (Workbook book = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            Sheet sheet = book.getSheetAt(0);
            Row header = sheet.getRow(0);
            if (header == null) throw new BusinessException(ErrorCode.INVALID_ARGUMENT);
            DataFormatter formatter = new DataFormatter(Locale.ROOT);
            List<String> headers = new ArrayList<>();
            for (int i = 0; i < header.getLastCellNum(); i++) headers.add(cellValue(header.getCell(i), formatter, true));
            validateHeaders(headers);
            if (sheet.getLastRowNum() > MAX_ROWS) throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "最多导入 500 行", null);
            for (int i = 1; i <= sheet.getLastRowNum(); i++) {
                Row row = sheet.getRow(i);
                if (row == null) continue;
                List<String> values = new ArrayList<>();
                for (String field : HEADERS) {
                    int column = headers.indexOf(field);
                    values.add(column < 0 ? "" : cellValue(row.getCell(column), formatter, !field.equals("initialPassword")));
                }
                if (values.stream().anyMatch(text -> !text.isBlank())) rows.add(input(i + 1, values));
            }
        }
        return rows;
    }

    private static void validateHeaders(List<String> headers) {
        if (!headers.containsAll(HEADERS.subList(0, 6)) || !HEADERS.containsAll(headers)
                || new HashSet<>(headers).size() != headers.size()) {
            throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "表头须包含 account,initialPassword,name,studentNumber,college,grade，可选 className", null);
        }
    }

    private static String cellValue(Cell cell, DataFormatter formatter, boolean trim) {
        if (cell == null) return "";
        if (cell.getCellType() == CellType.FORMULA) throw new BusinessException(ErrorCode.INVALID_ARGUMENT, "导入文件不能包含公式", null);
        String value = formatter.formatCellValue(cell);
        return trim ? value.trim() : value;
    }

    private static InputRow input(int row, List<String> fields) {
        return new InputRow(row, new StudentCreate(fields.get(0).trim(), fields.get(1), fields.get(2).trim(),
                fields.get(3).trim(), fields.get(4).trim(), fields.get(5).trim(),
                fields.get(6).isBlank() ? null : fields.get(6).trim()));
    }
}
