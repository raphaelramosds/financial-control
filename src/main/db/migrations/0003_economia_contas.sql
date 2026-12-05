ALTER TABLE `economia` ADD `incluir_transporte` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Só continuam vinculadas as contas que já somavam na economia: contas "À vista" de uma economia "Contas à vista".
UPDATE `conta_fixa` SET `economia_destino_id` = NULL
WHERE `economia_destino_id` IS NOT NULL
  AND NOT (
    `economia_destino_id` IN (SELECT `id` FROM `economia` WHERE `tipo_valor` = 'calculado' AND `regra_calculo` = 'contas_a_vista')
    AND `categoria_id` IN (SELECT `id` FROM `categoria` WHERE `tipo` = 'a_vista')
  );--> statement-breakpoint
-- "Fatura cartão" (assinaturas + maior gasto com transporte) vira: assinaturas vinculadas + transporte marcado.
UPDATE `economia` SET `incluir_transporte` = true, `valor_fixo` = NULL WHERE `tipo_valor` = 'calculado' AND `regra_calculo` = 'fatura_cartao';--> statement-breakpoint
UPDATE `conta_fixa` SET `economia_destino_id` = (SELECT min(`id`) FROM `economia` WHERE `tipo_valor` = 'calculado' AND `regra_calculo` = 'fatura_cartao')
WHERE `economia_destino_id` IS NULL
  AND `categoria_id` IN (SELECT `id` FROM `categoria` WHERE `tipo` = 'assinatura');--> statement-breakpoint
UPDATE `economia` SET `valor_fixo` = NULL WHERE `tipo_valor` = 'calculado';--> statement-breakpoint
ALTER TABLE `economia` DROP COLUMN `tipo_valor`;--> statement-breakpoint
ALTER TABLE `economia` DROP COLUMN `regra_calculo`;
