ALTER TABLE tracks ADD COLUMN uploader_id INTEGER;
CREATE INDEX IF NOT EXISTS tracks_uploader_created ON tracks(uploader_id,created_at);
