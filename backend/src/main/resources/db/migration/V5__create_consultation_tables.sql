CREATE TABLE consultation_guard (
    id INT PRIMARY KEY
);
INSERT INTO consultation_guard(id) VALUES(1);

CREATE TABLE availability_slot (
    id VARCHAR(64) PRIMARY KEY,
    teacher_id VARCHAR(64) NOT NULL,
    start_at DATETIME(3) NOT NULL,
    end_at DATETIME(3) NOT NULL,
    location VARCHAR(200) NOT NULL,
    location_key VARCHAR(200) NOT NULL,
    note VARCHAR(500),
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    CHECK (end_at > start_at),
    INDEX idx_slot_teacher (teacher_id,status,start_at),
    INDEX idx_slot_location (location_key,status,start_at)
);
CREATE TABLE booking (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    slot_id VARCHAR(64) NOT NULL,
    active_slot_id VARCHAR(64) UNIQUE,
    contact_name VARCHAR(64) NOT NULL,
    contact_phone VARCHAR(32),
    topic VARCHAR(500) NOT NULL,
    expectation VARCHAR(500),
    preparation_notes VARCHAR(500),
    start_at DATETIME(3) NOT NULL,
    end_at DATETIME(3) NOT NULL,
    location VARCHAR(200) NOT NULL,
    status VARCHAR(32) NOT NULL,
    confirm_expires_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    completed_at DATETIME(3),
    request_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    FOREIGN KEY (slot_id) REFERENCES availability_slot(id),
    FOREIGN KEY (active_slot_id) REFERENCES availability_slot(id),
    UNIQUE KEY uk_booking_request (student_id,request_key),
    INDEX idx_booking_teacher (teacher_id,status,start_at),
    INDEX idx_booking_student (student_id,start_at)
);
CREATE TABLE booking_history (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL,
    from_status VARCHAR(32),
    to_status VARCHAR(32) NOT NULL,
    action VARCHAR(64) NOT NULL,
    actor_account_id VARCHAR(64),
    reason VARCHAR(500),
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (actor_account_id) REFERENCES account(id),
    INDEX idx_booking_history (booking_id,created_at)
);
CREATE TABLE reschedule_proposal (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL,
    original_slot_id VARCHAR(64) NOT NULL,
    proposed_slot_id VARCHAR(64) NOT NULL,
    active_booking_id VARCHAR(64) UNIQUE,
    active_proposed_slot_id VARCHAR(64) UNIQUE,
    previous_booking_status VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    reason VARCHAR(500),
    expires_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    responded_at DATETIME(3),
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (original_slot_id) REFERENCES availability_slot(id),
    FOREIGN KEY (proposed_slot_id) REFERENCES availability_slot(id),
    INDEX idx_proposal_expiry (status,expires_at)
);
CREATE TABLE booking_rating (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL UNIQUE,
    student_id VARCHAR(64) NOT NULL,
    stars INT NOT NULL,
    comment VARCHAR(500),
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    CHECK (stars BETWEEN 1 AND 5)
);
-- AI session generation is implemented later; only server-created summaries can be shared.
CREATE TABLE ai_summary (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    session_id VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    text TEXT NOT NULL,
    emotion_labels JSON NOT NULL,
    message_count INT NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES student(id),
    INDEX idx_summary_student (student_id,created_at)
);
CREATE TABLE shared_artifact (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL,
    summary_id VARCHAR(64) NOT NULL,
    summary_version BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    text TEXT NOT NULL,
    summary_created_at DATETIME(3) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    UNIQUE KEY uk_booking_summary (booking_id,summary_id),
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (summary_id) REFERENCES ai_summary(id)
);
CREATE TABLE consent (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    recipient_teacher_id VARCHAR(64) NOT NULL,
    booking_id VARCHAR(64) NOT NULL,
    artifact_id VARCHAR(64) NOT NULL UNIQUE,
    purpose VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    granted_at DATETIME(3) NOT NULL,
    revoked_at DATETIME(3),
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (recipient_teacher_id) REFERENCES teacher(id),
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (artifact_id) REFERENCES shared_artifact(id)
);
CREATE TABLE consultation_note (
    id VARCHAR(64) PRIMARY KEY,
    booking_id VARCHAR(64) NOT NULL UNIQUE,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    consulted_at DATETIME(3) NOT NULL,
    topic_category VARCHAR(128),
    content TEXT NOT NULL,
    recommendation TEXT,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (booking_id) REFERENCES booking(id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    INDEX idx_note_owner (teacher_id,student_id,consulted_at)
);
CREATE TABLE follow_up_case (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    active_student_id VARCHAR(64),
    source_booking_id VARCHAR(64),
    source_emergency_request_id VARCHAR(64),
    status VARCHAR(32) NOT NULL,
    opened_at DATETIME(3) NOT NULL,
    closed_at DATETIME(3),
    reason VARCHAR(500) NOT NULL,
    close_reason VARCHAR(500),
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    FOREIGN KEY (source_booking_id) REFERENCES booking(id),
    UNIQUE KEY uk_open_case (teacher_id,active_student_id),
    INDEX idx_case_owner (teacher_id,student_id,status)
);
CREATE TABLE follow_up (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    teacher_id VARCHAR(64) NOT NULL,
    scheduled_at DATETIME(3) NOT NULL,
    purpose VARCHAR(500) NOT NULL,
    status VARCHAR(32) NOT NULL,
    result VARCHAR(2000),
    completed_at DATETIME(3),
    created_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (case_id) REFERENCES follow_up_case(id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (teacher_id) REFERENCES teacher(id),
    INDEX idx_follow_up_owner (teacher_id,status,scheduled_at)
);
