CREATE TABLE woof_missing_dogs (
  id TEXT PRIMARY KEY NOT NULL,
  owner_hash TEXT NOT NULL,
  network_hash TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  card TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX woof_missing_dogs_area ON woof_missing_dogs (lat, expires_at);
--> statement-breakpoint
CREATE TABLE woof_sos_receivers (
  endpoint TEXT PRIMARY KEY NOT NULL,
  public_key TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX woof_sos_receivers_area ON woof_sos_receivers (lat, expires_at);
--> statement-breakpoint
CREATE TABLE woof_sos_signing_key (
  id INTEGER PRIMARY KEY CHECK(id=1),
  private_jwk TEXT NOT NULL
);
