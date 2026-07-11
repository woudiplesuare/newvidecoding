ALTER TABLE `launches` ADD `bonding_curve_address` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `score_breakdown` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `verdict` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `verdict_reasons` text;--> statement-breakpoint
ALTER TABLE `launches` ADD `market_cap_sol` real;--> statement-breakpoint
ALTER TABLE `launches` ADD `sol_raised` real;--> statement-breakpoint
ALTER TABLE `launches` ADD `curve_progress` real;--> statement-breakpoint
ALTER TABLE `launches` ADD `token_supply` real;--> statement-breakpoint
ALTER TABLE `launches` ADD `market_updated_at` integer;