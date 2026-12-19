CREATE TABLE account (
    id VARCHAR(64) PRIMARY KEY,
    account VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    credential_version BIGINT NOT NULL DEFAULT 1,
    version BIGINT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL,
    last_login_at DATETIME(3),
    CONSTRAINT chk_account_role CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN')),
    CONSTRAINT chk_account_status CHECK (status IN ('ACTIVE', 'DISABLED')),
    INDEX idx_account_role_status (role, status)
);

CREATE TABLE student (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    student_number VARCHAR(64) NOT NULL UNIQUE,
    college VARCHAR(128) NOT NULL,
    grade VARCHAR(64) NOT NULL,
    class_name VARCHAR(128),
    nickname VARCHAR(64),
    avatar_media_id VARCHAR(64)
);

CREATE TABLE teacher (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    employee_number VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(128),
    experience_years INT,
    contact_phone VARCHAR(32),
    specialties VARCHAR(2000) NOT NULL,
    introduction VARCHAR(2000),
    avatar_media_id VARCHAR(64),
    accepting_bookings BOOLEAN NOT NULL DEFAULT TRUE,
    emergency_receiver BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE admin_profile (
    account_id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(64) NOT NULL,
    contact_phone VARCHAR(32),
    avatar_media_id VARCHAR(64)
);

CREATE TABLE auth_session (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL,
    refresh_token_hash CHAR(64) NOT NULL UNIQUE,
    credential_version BIGINT NOT NULL,
    client_type VARCHAR(32) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    revoked_at DATETIME(3),
    INDEX idx_auth_session_account (account_id, revoked_at, expires_at)
);

CREATE TABLE auth_attempt (
    account_key CHAR(64) PRIMARY KEY,
    failure_count INT NOT NULL,
    window_started_at DATETIME(3) NOT NULL,
    blocked_until DATETIME(3)
);

CREATE TABLE student_assignment (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    assigned_by_account_id VARCHAR(64) NOT NULL,
    assigned_at DATETIME(3) NOT NULL,
    ended_at DATETIME(3),
    active_student_id VARCHAR(64) UNIQUE,
    reason VARCHAR(500) NOT NULL,
    end_reason VARCHAR(500),
    version BIGINT NOT NULL DEFAULT 1,
    CONSTRAINT chk_assignment_active CHECK (
       (ended_at IS NULL AND active_student_id IS NOT NULL AND active_student_id = student_id)
       OR (ended_at IS NOT NULL AND active_student_id IS NULL)
    ),
    INDEX idx_assignment_teacher (teacher_id, ended_at)
);

CREATE TABLE media (
    id VARCHAR(64) PRIMARY KEY,
    uploader_account_id VARCHAR(64) NOT NULL,
    purpose VARCHAR(32) NOT NULL,
    content_type VARCHAR(64) NOT NULL,
    size_bytes BIGINT NOT NULL,
    duration_ms BIGINT,
    width INT,
    height INT,
    status VARCHAR(32) NOT NULL,
    error_code VARCHAR(64),
    retryable BOOLEAN NOT NULL DEFAULT FALSE,
    storage_key VARCHAR(128) NOT NULL UNIQUE,
    checksum CHAR(64) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    INDEX idx_media_owner (uploader_account_id, purpose)
);

CREATE TABLE media_reference (
    id VARCHAR(64) PRIMARY KEY,
    media_id VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    CONSTRAINT uk_media_reference UNIQUE (media_id, target_type, target_id)
);

ALTER TABLE student ADD CONSTRAINT fk_student_avatar FOREIGN KEY (avatar_media_id) REFERENCES media(id);
ALTER TABLE teacher ADD CONSTRAINT fk_teacher_avatar FOREIGN KEY (avatar_media_id) REFERENCES media(id);
ALTER TABLE admin_profile ADD CONSTRAINT fk_admin_avatar FOREIGN KEY (avatar_media_id) REFERENCES media(id);

ALTER TABLE student ADD CONSTRAINT fk_student_account FOREIGN KEY (account_id) REFERENCES account(id);
ALTER TABLE teacher ADD CONSTRAINT fk_teacher_account FOREIGN KEY (account_id) REFERENCES account(id);
ALTER TABLE admin_profile ADD CONSTRAINT fk_admin_account FOREIGN KEY (account_id) REFERENCES account(id);
ALTER TABLE auth_session ADD CONSTRAINT fk_session_account FOREIGN KEY (account_id) REFERENCES account(id);
ALTER TABLE student_assignment ADD CONSTRAINT fk_assignment_student FOREIGN KEY (student_id) REFERENCES student(id);
ALTER TABLE student_assignment ADD CONSTRAINT fk_assignment_teacher FOREIGN KEY (teacher_id) REFERENCES teacher(id);
ALTER TABLE student_assignment ADD CONSTRAINT fk_assignment_operator FOREIGN KEY (assigned_by_account_id) REFERENCES account(id);
ALTER TABLE media ADD CONSTRAINT fk_media_uploader FOREIGN KEY (uploader_account_id) REFERENCES account(id);
ALTER TABLE media_reference ADD CONSTRAINT fk_media_reference FOREIGN KEY (media_id) REFERENCES media(id);
ALTER TABLE audit_log MODIFY COLUMN purpose VARCHAR(500);