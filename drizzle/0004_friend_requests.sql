CREATE TABLE woof_friend_profiles (
  id TEXT PRIMARY KEY NOT NULL,
  owner_hash TEXT NOT NULL,
  card TEXT NOT NULL,
  walking_until INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE woof_friend_links (
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0,
  visible_a INTEGER NOT NULL DEFAULT 0,
  visible_b INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (a,b)
);
--> statement-breakpoint
CREATE INDEX woof_friend_links_b ON woof_friend_links(b);
