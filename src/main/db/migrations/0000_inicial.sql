CREATE TABLE `banco` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`ativo` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `caixinha` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`banco_id` integer NOT NULL,
	`nome` text NOT NULL,
	`percentual_cdi` real,
	`observacoes` text DEFAULT '' NOT NULL,
	`tipo_valor` text NOT NULL,
	`regra_calculo` text,
	`valor_fixo` integer,
	FOREIGN KEY (`banco_id`) REFERENCES `banco`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `categoria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`tipo` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `config` (
	`chave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL,
	`atualizado_em` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `conta_fixa` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`descricao` text NOT NULL,
	`categoria_id` integer NOT NULL,
	`valor` integer NOT NULL,
	`caixinha_destino_id` integer,
	FOREIGN KEY (`categoria_id`) REFERENCES `categoria`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`caixinha_destino_id`) REFERENCES `caixinha`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `receita_fixa` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`descricao` text NOT NULL,
	`valor` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `saldo_bancario` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`banco_id` integer NOT NULL,
	`mes` text NOT NULL,
	`saldo` integer NOT NULL,
	FOREIGN KEY (`banco_id`) REFERENCES `banco`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `saldo_banco_mes_idx` ON `saldo_bancario` (`banco_id`,`mes`);--> statement-breakpoint
CREATE TABLE `transporte_mes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`mes` text NOT NULL,
	`app` text NOT NULL,
	`valor` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transporte_mes_app_idx` ON `transporte_mes` (`mes`,`app`);