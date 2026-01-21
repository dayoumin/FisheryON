CREATE TABLE `organization_keywords` (
	`id` text PRIMARY KEY NOT NULL,
	`keyword` text NOT NULL,
	`category` text,
	`description` text,
	`enabled` integer DEFAULT true NOT NULL,
	`created_by` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organization_keywords_keyword_unique` ON `organization_keywords` (`keyword`);--> statement-breakpoint
CREATE INDEX `org_keywords_enabled_idx` ON `organization_keywords` (`enabled`);--> statement-breakpoint
CREATE TABLE `trend_keywords` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`keyword` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `trend_keywords_user_id_idx` ON `trend_keywords` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `trend_keywords_user_keyword_idx` ON `trend_keywords` (`user_id`,`keyword`);