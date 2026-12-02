CREATE TABLE `live_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_hash` text NOT NULL,
	`invite_hash` text,
	`viewer_hash` text,
	`expires_at` integer NOT NULL,
	`box` text,
	`updated_at` integer
);
--> statement-breakpoint
CREATE INDEX `live_sessions_expiry` ON `live_sessions` (`expires_at`);