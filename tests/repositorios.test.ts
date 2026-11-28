import { beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, apagarTodosOsDados, type Conexao } from '../src/main/db'
import { criarRepositorios, ErroNegocio, type Repositorios } from '../src/main/repositories'
import { criarResumo } from '../src/main/services/resumo'

let repos: Repositorios
let conexao: Conexao

beforeEach(() => {
  conexao = abrirBanco(':memory:')
  repos = criarRepositorios(conexao.db)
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

  it('salva e altera a cor do banco (null = automática)', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    expect(b.cor).toBeNull()
    expect(repos.bancos.update(b.id, { nome: 'Nubank', cor: '#ff0000' }).cor).toBe('#ff0000')
    expect(() => repos.bancos.update(b.id, { nome: 'Nubank', cor: 'vermelho' })).toThrow()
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
    repos.config.set({ multiplicadorReserva: 12 })
    expect(repos.config.get().multiplicadorReserva).toBe(12)
  })

  it('resumo integra repositórios e cálculos', () => {
    const [ass] = repos.categorias.list().filter((c) => c.tipo === 'assinatura')
    const b = repos.bancos.create({ nome: 'MP' })
    repos.contasFixas.create({ descricao: 'Streaming', categoriaId: ass.id, valor: 5000 })
    repos.receitasFixas.create({ descricao: 'Salário', valor: 300000 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 1000 })
    repos.caixinhas.create({ bancoId: b.id, nome: 'Fatura', tipoValor: 'calculado', regraCalculo: 'fatura_cartao' })
    const r = criarResumo(repos).orcamento()
    expect(r.caixinhas[0].valor).toBe(6000)
    expect(r.salarioLiquido).toBe(295000)
    expect(r.quantoSobra).toBe(294000)
    expect(r.metaReserva).toBe(30000)
  })

  it('dashboard filtrado por período (e período invertido é corrigido)', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    for (const [mes, v] of [['2026-08', 100], ['2026-09', 200], ['2026-10', 300]] as const) {
      repos.transporte.upsert({ mes, app: 'Uber', valor: v })
      repos.saldos.upsert({ bancoId: b.id, mes, saldo: v * 10 })
    }
    const resumo = criarResumo(repos)
    const d = resumo.dashboard({ de: '2026-09', ate: '2026-09' })
    expect(d.transportePorMes.map((m) => m.mes)).toEqual(['2026-09'])
    expect(d.saldos.totalAtual).toBe(2000)
    expect(d.saldos.evolucao).toBe(1000)
    expect(d.mesesDisponiveis).toEqual(['2026-08', '2026-09', '2026-10'])
    expect(resumo.dashboard({ de: '2026-10', ate: '2026-08' }).periodo).toEqual({ de: '2026-08', ate: '2026-10' })
    expect(resumo.dashboard().transportePorMes).toHaveLength(3)
    expect(() => resumo.dashboard({ de: '2026-13' })).toThrow()
  })

  it('apagar todos os dados deixa o app como numa instalação nova', () => {
    const [cat] = repos.categorias.list()
    const b = repos.bancos.create({ nome: 'Nubank', cor: '#ff0000' })
    repos.caixinhas.create({ bancoId: b.id, nome: 'Reserva', tipoValor: 'fixo', valorFixo: 1000 })
    repos.contasFixas.create({ descricao: 'Internet', categoriaId: cat.id, valor: 100 })
    repos.receitasFixas.create({ descricao: 'Salário', valor: 1000 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 10 })
    repos.saldos.upsert({ bancoId: b.id, mes: '2026-10', saldo: 50 })
    repos.config.set({ multiplicadorReserva: 12 })

    apagarTodosOsDados(conexao)

    for (const lista of [repos.bancos.list(), repos.caixinhas.list(), repos.contasFixas.list(), repos.receitasFixas.list(), repos.transporte.list(), repos.saldos.list()]) {
      expect(lista).toHaveLength(0)
    }
    expect(repos.config.get().multiplicadorReserva).toBe(6)
    expect(repos.categorias.list().map((c) => c.tipo).sort()).toEqual(['a_vista', 'assinatura'])
    expect(repos.bancos.create({ nome: 'Novo' }).id).toBe(1) // ids reiniciados
  })
})
