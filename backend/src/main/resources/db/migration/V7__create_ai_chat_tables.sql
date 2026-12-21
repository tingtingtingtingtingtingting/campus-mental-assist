CREATE TABLE ai_session (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    active_student_id VARCHAR(64) UNIQUE,
    status VARCHAR(32) NOT NULL,
    summary_processing_status VARCHAR(32),
    error_code VARCHAR(64),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    finished_at DATETIME(3),
    discarded_at DATETIME(3),
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    INDEX idx_ai_session_student (student_id,created_at)
);

CREATE TABLE ai_message (
    id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    sender VARCHAR(32) NOT NULL,
    client_message_id VARCHAR(128),
    text TEXT NOT NULL,
    input_modality VARCHAR(32),
    status VARCHAR(32) NOT NULL,
    error_code VARCHAR(64),
    reply_to_message_id VARCHAR(64) UNIQUE,
    sequence_no BIGINT NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    FOREIGN KEY (session_id) REFERENCES ai_session(id),
    FOREIGN KEY (reply_to_message_id) REFERENCES ai_message(id),
    UNIQUE KEY uk_ai_client_message (session_id,client_message_id),
    UNIQUE KEY uk_ai_message_sequence (session_id,sequence_no)
);

ALTER TABLE ai_summary ADD COLUMN model_name VARCHAR(128);
