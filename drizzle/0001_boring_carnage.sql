ALTER TABLE `launches` ADD `creator_address` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `signature` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `metadata_uri` text;--> statement-breakpoint
CREATE INDEX `launches_creator_idx` ON `launches` (`creator_address`);