CREATE TABLE `email_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`email` text NOT NULL,
	`frequency` text DEFAULT 'weekly' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`custom_keywords` text,
	`last_sent_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `email_subs_user_id_idx` ON `email_subscriptions` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `email_subs_email_idx` ON `email_subscriptions` (`email`);