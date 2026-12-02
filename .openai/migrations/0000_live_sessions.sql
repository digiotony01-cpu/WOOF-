CREATE TABLE live_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  owner_hash TEXT NOT NULL,
  invite_hash TEXT,
  viewer_hash TEXT,
  expires_at INTEGER NOT NULL,
  box TEXT,
  updated_at INTEGER
);
--> statement-breakpoint
CREATE INDEX live_sessions_expiry ON live_sessions (expires_at);
