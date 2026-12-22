ALTER TABLE article DROP INDEX idx_article_public;
CREATE INDEX idx_article_public ON article (status, published_at);
ALTER TABLE article DROP COLUMN type;
