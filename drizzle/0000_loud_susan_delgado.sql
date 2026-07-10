CREATE TABLE `developer_tags` (
	`developer_id` integer NOT NULL,
	`tag_id` integer NOT NULL,
	PRIMARY KEY(`developer_id`, `tag_id`),
	FOREIGN KEY (`developer_id`) REFERENCES `developers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `developers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`primary_address` text NOT NULL,
	`chain` text DEFAULT 'solana' NOT NULL,
	`tier` text DEFAULT 'unrated' NOT NULL,
	`alpha_score` real DEFAULT 0 NOT NULL,
	`monitoring_enabled` integer DEFAULT false NOT NULL,
	`notes` text,
	`launch_count` integer DEFAULT 0 NOT NULL,
	`success_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`action` text NOT NULL,
	`entity_type` text,
	`entity_id` integer,
	`metadata` text,
	`message` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `launches` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`developer_id` integer,
	`token_address` text NOT NULL,
	`chain` text DEFAULT 'solana' NOT NULL,
	`name` text NOT NULL,
	`symbol` text NOT NULL,
	`status` text DEFAULT 'detected' NOT NULL,
	`market_cap_usd` real,
	`liquidity_usd` real,
	`alpha_score` real DEFAULT 0 NOT NULL,
	`launched_at` integer,
	`detected_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`developer_id`) REFERENCES `developers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`level` text DEFAULT 'info' NOT NULL,
	`title` text NOT NULL,
	`body` text,
	`link` text,
	`developer_id` integer,
	`read` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`developer_id`) REFERENCES `developers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `statistics` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`metric` text NOT NULL,
	`scope` text,
	`value` real DEFAULT 0 NOT NULL,
	`captured_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT 'brand' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `wallets` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`developer_id` integer,
	`address` text NOT NULL,
	`chain` text DEFAULT 'solana' NOT NULL,
	`label` text,
	`cluster_confidence` real DEFAULT 0 NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`first_seen_at` integer,
	`last_seen_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`developer_id`) REFERENCES `developers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `developer_tags_tag_idx` ON `developer_tags` (`tag_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `developers_address_chain_idx` ON `developers` (`primary_address`,`chain`);--> statement-breakpoint
CREATE INDEX `developers_tier_idx` ON `developers` (`tier`);--> statement-breakpoint
CREATE INDEX `developers_alpha_idx` ON `developers` (`alpha_score`);--> statement-breakpoint
CREATE INDEX `history_action_idx` ON `history` (`action`);--> statement-breakpoint
CREATE INDEX `history_created_idx` ON `history` (`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `launches_token_chain_idx` ON `launches` (`token_address`,`chain`);--> statement-breakpoint
CREATE INDEX `launches_developer_idx` ON `launches` (`developer_id`);--> statement-breakpoint
CREATE INDEX `launches_status_idx` ON `launches` (`status`);--> statement-breakpoint
CREATE INDEX `launches_detected_idx` ON `launches` (`detected_at`);--> statement-breakpoint
CREATE INDEX `notifications_read_idx` ON `notifications` (`read`);--> statement-breakpoint
CREATE INDEX `notifications_created_idx` ON `notifications` (`created_at`);--> statement-breakpoint
CREATE INDEX `statistics_metric_idx` ON `statistics` (`metric`);--> statement-breakpoint
CREATE INDEX `statistics_captured_idx` ON `statistics` (`captured_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `tags_name_idx` ON `tags` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `wallets_address_chain_idx` ON `wallets` (`address`,`chain`);--> statement-breakpoint
CREATE INDEX `wallets_developer_idx` ON `wallets` (`developer_id`);