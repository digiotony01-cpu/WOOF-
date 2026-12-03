CREATE TABLE `woof_observations` (
	`place` text NOT NULL,
	`category` integer NOT NULL,
	`slot` text NOT NULL,
	`value` text NOT NULL,
	`day` integer NOT NULL,
	`actor` text NOT NULL,
	PRIMARY KEY(`place`, `category`, `slot`, `actor`)
);
--> statement-breakpoint
CREATE INDEX `woof_observation_day` ON `woof_observations` (`day`);--> statement-breakpoint
CREATE INDEX `woof_observation_actor` ON `woof_observations` (`actor`);--> statement-breakpoint
CREATE TABLE `woof_relays` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_hash` text NOT NULL,
	`invite_hash` text NOT NULL,
	`chapter` text NOT NULL,
	`first_box` text NOT NULL,
	`second_box` text,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `woof_relay_expiry` ON `woof_relays` (`expires_at`);