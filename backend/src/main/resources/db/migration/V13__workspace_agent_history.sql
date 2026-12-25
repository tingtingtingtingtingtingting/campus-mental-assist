CREATE TABLE workspace_agent_turn (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL,
    conversation_id VARCHAR(64) NOT NULL,
    question VARCHAR(500) NOT NULL,
    answer JSON NOT NULL,
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (account_id) REFERENCES account(id),
    INDEX idx_agent_history (account_id, conversation_id, created_at, id)
);
