CREATE TABLE audit_log (
    id VARCHAR(64) PRIMARY KEY,
    actor_account_id VARCHAR(64),
    role VARCHAR(32),
    action VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(64),
    purpose VARCHAR(255),
    request_id VARCHAR(64) NOT NULL,
    result VARCHAR(32) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    INDEX idx_audit_actor_action_time (actor_account_id, action, created_at),
    INDEX idx_audit_target_time (target_type, target_id, created_at),
    INDEX idx_audit_request (request_id)
);

CREATE TABLE idempotency_record (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL,
    operation VARCHAR(255) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    resource_type VARCHAR(64),
    resource_id VARCHAR(64),
    lease_until DATETIME(3),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    CONSTRAINT uk_idempotency_request UNIQUE (account_id, operation, idempotency_key),
    CONSTRAINT chk_idempotency_status CHECK (status IN ('PROCESSING', 'SUCCEEDED', 'FAILED')),
    INDEX idx_idempotency_expiry (expires_at)
);

CREATE TABLE async_task (
    id VARCHAR(64) PRIMARY KEY,
    task_type VARCHAR(64) NOT NULL,
    deduplication_key VARCHAR(128) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    payload JSON NOT NULL,
    status VARCHAR(32) NOT NULL,
    attempt INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 3,
    next_run_at DATETIME(3) NOT NULL,
    lease_owner VARCHAR(64),
    lease_until DATETIME(3),
    last_error_code VARCHAR(64),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    CONSTRAINT uk_async_task_dedup UNIQUE (task_type, deduplication_key),
    CONSTRAINT chk_async_task_status CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
    CONSTRAINT chk_async_task_attempts CHECK (attempt >= 0 AND max_attempts > 0 AND attempt <= max_attempts),
    INDEX idx_async_task_schedule (status, next_run_at),
    INDEX idx_async_task_lease (status, lease_until),
    INDEX idx_async_task_target (target_type, target_id)
);
