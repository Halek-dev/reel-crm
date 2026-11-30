CREATE TABLE `day_plans` (
	`date` text NOT NULL,
	`account_id` integer NOT NULL,
	`reels` integer NOT NULL,
	PRIMARY KEY(`date`, `account_id`),
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
DROP INDEX "accounts_handle_unique";--> statement-breakpoint
DROP INDEX "alerts_day_account";--> statement-breakpoint
DROP INDEX "reels_list_pos";--> statement-breakpoint
DROP INDEX "tasks_date";--> statement-breakpoint
DROP INDEX "tasks_reel";--> statement-breakpoint
DROP INDEX "users_email_unique";--> statement-breakpoint
ALTER TABLE `accounts` ALTER COLUMN "handle" TO "handle" text;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_handle_unique` ON `accounts` (`handle`);--> statement-breakpoint
CREATE UNIQUE INDEX `alerts_day_account` ON `alerts` (`date`,`account_id`);--> statement-breakpoint
CREATE INDEX `reels_list_pos` ON `reels` (`list_id`,`position`);--> statement-breakpoint
CREATE INDEX `tasks_date` ON `tasks` (`date`);--> statement-breakpoint
CREATE INDEX `tasks_reel` ON `tasks` (`reel_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
ALTER TABLE `accounts` ADD `previous_handle` text;--> statement-breakpoint
ALTER TABLE `settings` ALTER COLUMN "usage_scope" TO "usage_scope" text NOT NULL DEFAULT 'account';--> statement-breakpoint
ALTER TABLE `settings` ALTER COLUMN "default_reels_per_day" TO "default_reels_per_day" integer NOT NULL DEFAULT 2;--> statement-breakpoint
ALTER TABLE `settings` ALTER COLUMN "generation_time" TO "generation_time" text NOT NULL DEFAULT '18:00';--> statement-breakpoint
ALTER TABLE `settings` ADD `repeat_after_days` integer;--> statement-breakpoint
ALTER TABLE `settings` ADD `same_day_rule` text DEFAULT 'spread' NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `max_accounts_per_reel_per_day` integer;--> statement-breakpoint
ALTER TABLE `tasks` ADD `posted_by_id` integer REFERENCES users(id);--> statement-breakpoint
UPDATE `settings` SET `usage_scope` = 'account' WHERE `usage_scope` = 'model';--> statement-breakpoint
UPDATE `settings` SET `default_reels_per_day` = 2 WHERE `default_reels_per_day` = 1;--> statement-breakpoint
UPDATE `settings` SET `generation_time` = '18:00' WHERE `generation_time` = '06:00';