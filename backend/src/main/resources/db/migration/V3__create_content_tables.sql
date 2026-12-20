CREATE TABLE article (
    id VARCHAR(64) PRIMARY KEY,
    author_id VARCHAR(64) NOT NULL,
    type VARCHAR(32) NOT NULL,
    category VARCHAR(128) NOT NULL,
    tags JSON NOT NULL,
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    title VARCHAR(200) NOT NULL,
    summary VARCHAR(1000) NOT NULL,
    cover_media_id VARCHAR(64),
    content LONGTEXT NOT NULL,
    content_format VARCHAR(32) NOT NULL DEFAULT 'MARKDOWN',
    status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    published_at DATETIME(3),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (author_id) REFERENCES teacher(id),
    FOREIGN KEY (cover_media_id) REFERENCES media(id),
    INDEX idx_article_public (status, type, published_at),
    INDEX idx_article_author (author_id, status, updated_at)
);
CREATE TABLE article_comment (
    id VARCHAR(64) PRIMARY KEY,
    article_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    content VARCHAR(500) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'VISIBLE',
    visibility_reason VARCHAR(500),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (article_id) REFERENCES article(id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    INDEX idx_article_comment (article_id,status,created_at)
);
CREATE TABLE article_view (
    article_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    client_view_id VARCHAR(128) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    PRIMARY KEY (article_id,student_id,client_view_id),
    FOREIGN KEY (article_id) REFERENCES article(id),
    FOREIGN KEY (student_id) REFERENCES student(id)
);
CREATE TABLE tree_post (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    content TEXT NOT NULL,
    tags JSON NOT NULL,
    voice_media_id VARCHAR(64),
    anonymous BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(32) NOT NULL DEFAULT 'VISIBLE',
    visibility_reason VARCHAR(500),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (student_id) REFERENCES student(id),
    FOREIGN KEY (voice_media_id) REFERENCES media(id),
    INDEX idx_tree_visible (status,created_at),
    INDEX idx_tree_owner (student_id,created_at)
);
CREATE TABLE tree_post_media (
    post_id VARCHAR(64) NOT NULL,
    media_id VARCHAR(64) NOT NULL,
    position INT NOT NULL,
    PRIMARY KEY (post_id,media_id),
    FOREIGN KEY (post_id) REFERENCES tree_post(id),
    FOREIGN KEY (media_id) REFERENCES media(id)
);
CREATE TABLE tree_reply (
    id VARCHAR(64) PRIMARY KEY,
    post_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    content VARCHAR(500) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'VISIBLE',
    visibility_reason VARCHAR(500),
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (post_id) REFERENCES tree_post(id),
    FOREIGN KEY (student_id) REFERENCES student(id),
    INDEX idx_tree_reply (post_id,status,created_at)
);
CREATE TABLE content_interaction (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    target_type VARCHAR(32) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    kind VARCHAR(32) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    UNIQUE KEY uk_interaction (student_id,target_type,target_id,kind),
    INDEX idx_interaction_target (target_type,target_id,kind),
    FOREIGN KEY (student_id) REFERENCES student(id)
);
CREATE TABLE content_report (
    id VARCHAR(64) PRIMARY KEY,
    reporter_student_id VARCHAR(64) NOT NULL,
    target_type VARCHAR(32) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    description VARCHAR(500),
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME(3) NOT NULL,
    handled_at DATETIME(3),
    handler_account_id VARCHAR(64),
    resolution_reason VARCHAR(500),
    version BIGINT NOT NULL DEFAULT 1,
    FOREIGN KEY (reporter_student_id) REFERENCES student(id),
    FOREIGN KEY (handler_account_id) REFERENCES account(id),
    INDEX idx_report_target (target_type,target_id,status)
);
CREATE TABLE moderation_action (
    id VARCHAR(64) PRIMARY KEY,
    target_type VARCHAR(32) NOT NULL,
    target_id VARCHAR(64) NOT NULL,
    report_id VARCHAR(64),
    actor_account_id VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    FOREIGN KEY (actor_account_id) REFERENCES account(id),
    FOREIGN KEY (report_id) REFERENCES content_report(id),
    INDEX idx_moderation_target (target_type,target_id,created_at)
);

