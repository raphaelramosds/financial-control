import { beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco } from '../src/main/db'
import { criarRepositorios, ErroNegocio, type Repositorios } from '../src/main/repositories'
import { criarResumo } from '../src/main/services/resumo'

let repos: Repositorios

beforeEach(() => {
  repos = criarRepositorios(abrirBanco(':memory:').db)
})

describe('repositórios (SQLite em memória)', () => {
  it('cria categorias padrão', () => {
    expect(repos.categorias.list().map((c) => c.tipo).sort()).toEqual(['a_vista', 'assinatura'])
  })

  it('CRUD de contas fixas com validação', () => {
    const cat = repos.categorias.list()[0]
    const c = repos.contasFixas.create({ descricao: 'Internet', categoriaId: cat.id, valor: 9990 })
    expect(c.caixinhaDestinoId).toBeNull()
    repos.contasFixas.update(c.id, { descricao: 'Internet fibra', categoriaId: cat.id, valor: 10990 })
    expect(repos.contasFixas.list()[0]).toMatchObject({ descricao: 'Internet fibra', valor: 10990 })
    expect(() => repos.contasFixas.create({ descricao: '', categoriaId: cat.id, valor: 1 })).toThrow()
    expect(() => repos.contasFixas.create({ descricao: 'X', categoriaId: cat.id, valor: -1 })).toThrow()
    repos.contasFixas.remove(c.id)
    expect(repos.contasFixas.list()).toHaveLength(0)
  })

  it('não remove banco com caixinhas vinculadas', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    repos.caixinhas.create({ bancoId: b.id, nome: 'Reserva', tipoValor: 'fixo', valorFixo: 1000 })
    expect(() => repos.bancos.remove(b.id)).toThrow(ErroNegocio)
  })

  it('caixinha calculada descarta valor fixo e exige regra', () => {
    const b = repos.bancos.create({ nome: 'MP' })
    const cx = repos.caixinhas.create({ bancoId: b.id, nome: 'Fatura', tipoValor: 'calculado', regraCalculo: 'fatura_cartao', valorFixo: 50 })
    expect(cx.valorFixo).toBeNull()
    expect(() => repos.caixinhas.create({ bancoId: b.id, nome: 'X', tipoValor: 'calculado' })).toThrow()
  })

  it('upsert de saldo e transporte por mês', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    repos.saldos.upsert({ bancoId: b.id, mes: '2026-10', saldo: 100 })
    repos.saldos.upsert({ bancoId: b.id, mes: '2026-10', saldo: 250 })
    expect(repos.saldos.list()).toHaveLength(1)
    expect(repos.saldos.list()[0].saldo).toBe(250)
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 10 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 20 })
    expect(repos.transporte.list()).toEqual([expect.objectContaining({ valor: 20 })])
    expect(() => repos.saldos.upsert({ bancoId: b.id, mes: '2026-13', saldo: 1 })).toThrow()
  })

  it('config com valores padrão e persistência', () => {
    expect(repos.config.get().multiplicadorReserva).toBe(6)
    repos.config.set({ ...repos.config.get(), diversao: 12119 })
    expect(repos.config.get().diversao).toBe(12119)
  })

  it('resumo integra repositórios e cálculos', () => {
    const [ass] = repos.categorias.list().filter((c) => c.tipo === 'assinatura')
    const b = repos.bancos.create({ nome: 'MP' })
    repos.contasFixas.create({ descricao: 'Streaming', categoriaId: ass.id, valor: 5000 })
    repos.receitasFixas.create({ descricao: 'Salário', valor: 300000 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 1000 })
    repos.config.set({ ...repos.config.get(), diversao: 2000 })
    repos.caixinhas.create({ bancoId: b.id, nome: 'Fatura', tipoValor: 'calculado', regraCalculo: 'fatura_cartao' })
    const r = criarResumo(repos).orcamento()
    expect(r.caixinhas[0].valor).toBe(8000)
    expect(r.salarioLiquido).toBe(295000)
    expect(r.quantoSobra).toBe(292000)
    expect(r.metaReserva).toBe(30000)
  })
})
