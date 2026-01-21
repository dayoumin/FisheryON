CREATE TABLE `keywords` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`keyword` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `keywords_user_id_idx` ON `keywords` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `keywords_user_keyword_idx` ON `keywords` (`user_id`,`keyword`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`is_read` integer DEFAULT false NOT NULL,
	`read_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `trends` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`source` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`abstract` text,
	`url` text NOT NULL,
	`doi` text,
	`authors` text NOT NULL,
	`journal` text,
	`publisher` text,
	`publication_date` text NOT NULL,
	`publication_year` integer NOT NULL,
	`citation_count` integer,
	`matched_keywords` text NOT NULL,
	`metadata` text,
	`collected_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `trends_source_idx` ON `trends` (`source`);--> statement-breakpoint
CREATE INDEX `trends_pub_year_idx` ON `trends` (`publication_year`);--> statement-breakpoint
CREATE INDEX `trends_collected_at_idx` ON `trends` (`collected_at`);--> statement-breakpoint
CREATE TABLE `user_trends` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`trend_id` text NOT NULL,
	`is_read` integer DEFAULT false NOT NULL,
	`is_saved` integer DEFAULT false NOT NULL,
	`read_at` text,
	`saved_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`trend_id`) REFERENCES `trends`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`display_name` text,
	`avatar_url` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);