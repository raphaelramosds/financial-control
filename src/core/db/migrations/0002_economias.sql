ALTER TABLE `caixinha` RENAME TO `economia`;--> statement-breakpoint
ALTER TABLE `economia` ADD `destino` text DEFAULT 'caixinha' NOT NULL;--> statement-breakpoint
ALTER TABLE `conta_fixa` RENAME COLUMN `caixinha_destino_id` TO `economia_destino_id`;
