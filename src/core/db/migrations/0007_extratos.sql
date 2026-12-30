CREATE TABLE `categoria_estabelecimento` (
	`estabelecimento` text PRIMARY KEY NOT NULL,
	`categoria` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `extrato` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tipo` text NOT NULL,
	`emissor` text NOT NULL,
	`mes` text NOT NULL,
	`vencimento` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `extrato_tipo_emissor_mes_idx` ON `extrato` (`tipo`,`emissor`,`mes`);--> statement-breakpoint
CREATE TABLE `lancamento_extrato` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`extrato_id` integer NOT NULL,
	`data` text NOT NULL,
	`descricao` text NOT NULL,
	`valor` integer NOT NULL,
	`parcela` integer,
	`parcelas` integer,
	`natureza` text NOT NULL,
	`categoria` text,
	FOREIGN KEY (`extrato_id`) REFERENCES `extrato`(`id`) ON UPDATE no action ON DELETE cascade
);
