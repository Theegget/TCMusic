CREATE TABLE IF NOT EXISTS tracks (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL,
 artist TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 audio_name TEXT NOT NULL UNIQUE,
 texture_name TEXT UNIQUE,
 disc INTEGER NOT NULL DEFAULT 0 CHECK(disc IN (0,1)),
 status TEXT NOT NULL CHECK(status IN ('uploading','upload_failed','pending','approving','approved')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tracks_status_created ON tracks(status,created_at);
