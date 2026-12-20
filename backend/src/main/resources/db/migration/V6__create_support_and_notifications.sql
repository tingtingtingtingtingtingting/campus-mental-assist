CREATE TABLE emergency_settings (
    id INT PRIMARY KEY,
    ack_timeout_seconds INT NOT NULL DEFAULT 900,
    public_contacts JSON NOT NULL,
    backup_contacts JSON NOT NULL,
    channels JSON NOT NULL,
    service_description VARCHAR(1000) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    CHECK (ack_timeout_seconds >= 30)
);
INSERT INTO emergency_settings(id,public_contacts,backup_contacts,channels,service_description)
VALUES(1,'[]','[]','[{"type":"IN_APP","enabled":true}]','学校心理中心站内求助。提交后可查看处理进度。');

CREATE TABLE emergency_request (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    message VARCHAR(1000),
    contact_phone VARCHAR(32),
    preferred_contact_method VARCHAR(64),
    status VARCHAR(32) NOT NULL,
    handler_teacher_id VARCHAR(64),
    request_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    accepted_at DATETIME(3),
    closed_at DATETIME(3),
    updated_at DATETIME(3) NOT NULL,
    escalated_at DATETIME(3),
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (handler_teacher_id) REFERENCES teacher(id),
    UNIQUE KEY uk_emergency_request (student_id,request_key),
    INDEX idx_emergency_queue (status,created_at),
    INDEX idx_emergency_handler (handler_teacher_id,status)
);
CREATE TABLE emergency_history (
    id VARCHAR(64) PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    from_status VARCHAR(32),
    to_status VARCHAR(32) NOT NULL,
    actor_account_id VARCHAR(64),
    from_teacher_id VARCHAR(64),
    to_teacher_id VARCHAR(64),
    note VARCHAR(2000),
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (request_id) REFERENCES emergency_request(id),
    FOREIGN KEY (actor_account_id) REFERENCES account(id),
    INDEX idx_emergency_history (request_id,created_at)
);
CREATE TABLE emergency_transfer (
    id VARCHAR(64) PRIMARY KEY,
    request_id VARCHAR(64) NOT NULL,
    active_request_id VARCHAR(64) UNIQUE,
    from_teacher_id VARCHAR(64) NOT NULL,
    to_teacher_id VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    responded_at DATETIME(3),
    FOREIGN KEY (request_id) REFERENCES emergency_request(id),
    FOREIGN KEY (from_teacher_id) REFERENCES teacher(id),
    FOREIGN KEY (to_teacher_id) REFERENCES teacher(id),
    INDEX idx_transfer_recipient (to_teacher_id,status)
);
ALTER TABLE follow_up_case ADD CONSTRAINT fk_case_emergency FOREIGN KEY (source_emergency_request_id) REFERENCES emergency_request(id);

CREATE TABLE feedback (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    content VARCHAR(2000) NOT NULL,
    type VARCHAR(64),
    contact_phone VARCHAR(32),
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    reply VARCHAR(2000),
    handled_by_account_id VARCHAR(64),
    handled_at DATETIME(3),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    request_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (handled_by_account_id) REFERENCES account(id),
    UNIQUE KEY uk_feedback_request (student_id,request_key),
    INDEX idx_feedback_status (status,created_at)
);
CREATE TABLE feedback_history (
    id VARCHAR(64) PRIMARY KEY,
    feedback_id VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    actor_account_id VARCHAR(64),
    reply VARCHAR(2000),
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (feedback_id) REFERENCES feedback(id),
    FOREIGN KEY (actor_account_id) REFERENCES account(id),
    INDEX idx_feedback_history (feedback_id,created_at)
);
CREATE TABLE notification (
    id VARCHAR(64) PRIMARY KEY,
    recipient_account_id VARCHAR(64) NOT NULL,
    type VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary VARCHAR(500) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    event_key VARCHAR(200) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    read_at DATETIME(3),
    FOREIGN KEY (recipient_account_id) REFERENCES account(id),
    UNIQUE KEY uk_notification_event (recipient_account_id,event_key),
    INDEX idx_notification_inbox (recipient_account_id,read_at,created_at)
);
CREATE TABLE notification_preference (
    account_id VARCHAR(64) PRIMARY KEY,
    booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    follow_up_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    feedback_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    tree_reply_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    assessment_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    mood_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (account_id) REFERENCES account(id)
);
CREATE TABLE notification_attempt (
    id VARCHAR(64) PRIMARY KEY,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    request_id VARCHAR(64),
    notification_id VARCHAR(64),
    recipient_ref VARCHAR(128) NOT NULL,
    channel VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    attempted_at DATETIME(3) NOT NULL,
    retry_count INT NOT NULL DEFAULT 0,
    failure_reason VARCHAR(200),
    FOREIGN KEY (request_id) REFERENCES emergency_request(id),
    FOREIGN KEY (notification_id) REFERENCES notification(id),
    INDEX idx_attempt_request (request_id,attempted_at),
    INDEX idx_attempt_target (target_type,target_id,attempted_at)
);
