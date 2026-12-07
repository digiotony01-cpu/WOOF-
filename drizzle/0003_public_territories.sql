CREATE TABLE woof_public_marks (
  id TEXT PRIMARY KEY NOT NULL,
  actor TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  diameter INTEGER NOT NULL,
  contested INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX woof_public_marks_geo ON woof_public_marks(lat, lng);
--> statement-breakpoint
CREATE INDEX woof_public_marks_expiry ON woof_public_marks(expires_at);
--> statement-breakpoint
CREATE INDEX woof_public_marks_actor ON woof_public_marks(actor);
