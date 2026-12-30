import { expect, it } from 'vitest'
import { parcelasAPagar, pendencias } from '@shared/extratos'
import { mesAtual } from '@shared/month'
import { criarApiDeDados } from '../src/core/api'
import { criarContexto } from '../src/core/contexto'

it('os dados do tour preenchem todas as telas e não tocam no banco da pessoa', () => {
  const ctx = criarContexto(':memory:')
  const api = criarApiDeDados(ctx)
  const demo = api.demo.dados()
  for (const lista of [demo.bancos, demo.contasFixas, demo.receitasFixas, demo.saldos, demo.resumoOrcamento.economias]) expect(lista.length).toBeGreaterThan(0)
  expect(demo.categorias).toHaveLength(3)
  expect(demo.resumoSaldos.evolucao).not.toBeNull()

  const fatura = demo.extratos.at(-1)!
  expect(fatura.mes).toBe(mesAtual())
  expect(pendencias(fatura).map((p) => p.descricao).sort()).toEqual(['Estúdio Aurora', 'JR Serviços'])
  expect(parcelasAPagar(demo.extratos, fatura.mes).map((c) => [c.descricao, c.atual, c.parcelas])).toEqual([
    ['Magazine Luiza', 5, 10],
    ['Decathlon', 3, 6]
  ])

  expect(api.bancos.list()).toEqual([])
  expect(api.extratos.list()).toEqual([])
  ctx.conexao.sqlite.close()
})
