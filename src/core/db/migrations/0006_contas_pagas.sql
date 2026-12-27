CREATE TABLE `conta_paga` (
	`conta_id` integer NOT NULL,
	`mes` text NOT NULL,
	PRIMARY KEY(`conta_id`, `mes`),
	FOREIGN KEY (`conta_id`) REFERENCES `conta_fixa`(`id`) ON UPDATE no action ON DELETE cascade
);
