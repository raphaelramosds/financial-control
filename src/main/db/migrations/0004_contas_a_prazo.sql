ALTER TABLE `conta_fixa` ADD `parcelas` integer;--> statement-breakpoint
ALTER TABLE `conta_fixa` ADD `mes_inicio` text;--> statement-breakpoint
-- Bancos existentes ganham a categoria "A prazo"; num banco novo (sem categorias) quem a cria é o seed.
INSERT INTO `categoria` (`nome`, `tipo`) SELECT 'A prazo', 'a_prazo' WHERE EXISTS (SELECT 1 FROM `categoria`);
