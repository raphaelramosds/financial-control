import Database from 'better-sqlite3'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, aplicarMigracoes, apagarTodosOsDados, type Conexao } from '../src/core/db'
import { criarRepositorios, ErroNegocio, type Repositorios } from '../src/core/repositories'
import { criarResumo } from '../src/core/services/resumo'

let repos: Repositorios
let conexao: Conexao

beforeEach(() => {
  conexao = abrirBanco(':memory:')
  repos = criarRepositorios(conexao.db)
})

describe('repositórios (SQLite em memória)', () => {
  it('cria categorias padrão', () => {
    expect(repos.categorias.list().map((c) => c.tipo).sort()).toEqual(['a_prazo', 'a_vista', 'assinatura'])
  })

  it('CRUD de contas fixas com validação', () => {
    const cat = repos.categorias.list().find((c) => c.tipo === 'a_vista')!
    const c = repos.contasFixas.create({ descricao: 'Internet', categoriaId: cat.id, valor: 9990 })
    expect(c.economiaDestinoId).toBeNull()
    repos.contasFixas.update(c.id, { descricao: 'Internet fibra', categoriaId: cat.id, valor: 10990 })
    expect(repos.contasFixas.list()[0]).toMatchObject({ descricao: 'Internet fibra', valor: 10990 })
    expect(() => repos.contasFixas.create({ descricao: '', categoriaId: cat.id, valor: 1 })).toThrow()
    expect(() => repos.contasFixas.create({ descricao: 'X', categoriaId: cat.id, valor: -1 })).toThrow()
    repos.contasFixas.remove(c.id)
    expect(repos.contasFixas.list()).toHaveLength(0)
  })

  it('conta pontual guarda só o mês e exige o dia; volta a ser mensal sem o mês', () => {
    const categoriaId = repos.categorias.list().find((c) => c.tipo === 'a_vista')!.id
    const base = { descricao: 'IPVA', categoriaId, valor: 90000 }
    expect(() => repos.contasFixas.create({ ...base, mesInicio: '2027-01' })).toThrow()
    const c = repos.contasFixas.create({ ...base, mesInicio: '2027-01', diaVencimento: 15 })
    expect(c).toMatchObject({ parcelas: null, mesInicio: '2027-01', diaVencimento: 15 })
    expect(repos.contasFixas.update(c.id, { ...base, diaVencimento: 15 })).toMatchObject({ parcelas: null, mesInicio: null })
  })

  it('conta a prazo exige parcelas e mês de início; as outras categorias os descartam', () => {
    const id = (tipo: string) => repos.categorias.list().find((c) => c.tipo === tipo)!.id
    const base = { descricao: 'Notebook', categoriaId: id('a_prazo'), valor: 120000 }
    expect(() => repos.contasFixas.create(base)).toThrow(ErroNegocio)
    expect(() => repos.contasFixas.create({ ...base, parcelas: 12 })).toThrow()
    expect(() => repos.contasFixas.create({ ...base, parcelas: 0, mesInicio: '2026-10' })).toThrow()
    const c = repos.contasFixas.create({ ...base, parcelas: 12, mesInicio: '2026-10' })
    expect(c).toMatchObject({ parcelas: 12, mesInicio: '2026-10' })

    const resumo = criarResumo(repos, () => '2026-11')
    expect(resumo.orcamento().quantoSobra).toBe(-10000)
    expect(resumo.dashboard({ de: '2026-12' }).parcelasPorMes).toHaveLength(10)
    // a parcela de out/2026 já passou: o dashboard mostra do mês atual em diante
    expect(resumo.dashboard().parcelasPorMes.map((m) => m.mes)).toEqual(resumo.dashboard().mesesDisponiveis)
    expect(resumo.dashboard({ de: '2026-01' }).parcelasPorMes).toHaveLength(11)
    expect(resumo.dashboard().parcelasPorMes[0]).toMatchObject({ mes: '2026-11', total: 10000 })

    expect(repos.contasFixas.update(c.id, { ...base, categoriaId: id('a_vista'), parcelas: 12, mesInicio: '2026-10' })).toMatchObject({ parcelas: null, mesInicio: null })
  })

  it('conta é marcada como paga mês a mês e as marcas somem com ela', () => {
    const categoriaId = repos.categorias.list().find((c) => c.tipo === 'a_vista')!.id
    const [a, b] = ['Internet', 'Aluguel'].map((descricao) => repos.contasFixas.create({ descricao, categoriaId, valor: 100 }))
    repos.contasPagas.marcar({ contaId: a.id, mes: '2026-12', paga: true })
    repos.contasPagas.marcar({ contaId: a.id, mes: '2026-12', paga: true }) // repetir não duplica
    repos.contasPagas.marcar({ contaId: a.id, mes: '2027-01', paga: true })
    repos.contasPagas.marcar({ contaId: b.id, mes: '2026-12', paga: true })
    repos.contasPagas.marcar({ contaId: a.id, mes: '2027-01', paga: false })
    expect(repos.contasPagas.list()).toEqual([a, b].map((c) => ({ contaId: c.id, mes: '2026-12' })))
    expect(() => repos.contasPagas.marcar({ contaId: 999, mes: '2026-12', paga: true })).toThrow('não existe mais')
    expect(() => repos.contasPagas.marcar({ contaId: a.id, mes: '2026-13', paga: true })).toThrow()
    repos.contasFixas.remove(a.id)
    expect(repos.contasPagas.list()).toEqual([{ contaId: b.id, mes: '2026-12' }])
  })

  it('dia do vencimento vai de 1 a 31 e pode faltar nas contas antigas', () => {
    const base = { descricao: 'Internet', categoriaId: repos.categorias.list().find((c) => c.tipo === 'a_vista')!.id, valor: 100 }
    expect(repos.contasFixas.create(base).diaVencimento).toBeNull()
    expect(repos.contasFixas.create({ ...base, diaVencimento: 31 }).diaVencimento).toBe(31)
    for (const diaVencimento of [0, 32, 1.5]) expect(() => repos.contasFixas.create({ ...base, diaVencimento })).toThrow()
  })

  it('salva e altera a cor do banco (null = automática)', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    expect(b.cor).toBeNull()
    expect(repos.bancos.update(b.id, { nome: 'Nubank', cor: '#ff0000' }).cor).toBe('#ff0000')
    expect(() => repos.bancos.update(b.id, { nome: 'Nubank', cor: 'vermelho' })).toThrow()
  })

  it('não remove banco com economias vinculadas', () => {
    const b = repos.bancos.create({ nome: 'Nubank' })
    repos.economias.create({ bancoId: b.id, nome: 'Reserva', valorFixo: 1000 })
    expect(() => repos.bancos.remove(b.id)).toThrow(ErroNegocio)
  })

  it('economia grava as contas escolhidas como vinculadas a ela', () => {
    const cat = repos.categorias.list().find((c) => c.tipo === 'a_vista')!
    const b = repos.bancos.create({ nome: 'MP' })
    const [luz, agua, gas] = ['Luz', 'Água', 'Gás'].map((descricao) => repos.contasFixas.create({ descricao, categoriaId: cat.id, valor: 100 }))
    const vinculos = () => Object.fromEntries(repos.contasFixas.list().map((c) => [c.descricao, c.economiaDestinoId]))

    const e1 = repos.economias.create({ bancoId: b.id, nome: 'Casa', contaIds: [luz.id, agua.id] })
    expect(e1).toMatchObject({ destino: 'caixinha', incluirTransporte: false, valorFixo: null })
    expect(e1).not.toHaveProperty('contaIds')
    expect(vinculos()).toEqual({ Luz: e1.id, Água: e1.id, Gás: null })

    // marcar uma conta de outra economia a transfere
    const e2 = repos.economias.create({ bancoId: b.id, nome: 'Outra', contaIds: [agua.id, gas.id] })
    expect(vinculos()).toEqual({ Luz: e1.id, Água: e2.id, Gás: e2.id })

    // desmarcar desvincula; editar não mexe nas contas de outras economias
    repos.economias.update(e1.id, { bancoId: b.id, nome: 'Casa', contaIds: [], incluirTransporte: true, valorFixo: 10 })
    expect(vinculos()).toEqual({ Luz: null, Água: e2.id, Gás: e2.id })

    // conta inexistente: nada é gravado
    expect(() => repos.economias.update(e2.id, { bancoId: b.id, nome: 'Mudou', contaIds: [gas.id, 999] })).toThrow(ErroNegocio)
    expect(repos.economias.list().find((e) => e.id === e2.id)?.nome).toBe('Outra')
    expect(vinculos()).toEqual({ Luz: null, Água: e2.id, Gás: e2.id })

    // excluir a economia libera as contas
    repos.economias.remove(e2.id)
    expect(vinculos()).toEqual({ Luz: null, Água: null, Gás: null })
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
    const streaming = repos.contasFixas.create({ descricao: 'Streaming', categoriaId: ass.id, valor: 5000 })
    repos.receitasFixas.create({ descricao: 'Salário', valor: 300000 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 1000 })
    repos.economias.create({ bancoId: b.id, nome: 'Fatura', contaIds: [streaming.id], incluirTransporte: true })
    const r = criarResumo(repos).orcamento()
    expect(r.economias[0]).toMatchObject({ valor: 6000, contaIds: [streaming.id], calculada: true })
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
    const cat = repos.categorias.list().find((c) => c.tipo === 'a_vista')!
    const b = repos.bancos.create({ nome: 'Nubank', cor: '#ff0000' })
    repos.economias.create({ bancoId: b.id, nome: 'Reserva', valorFixo: 1000 })
    repos.contasFixas.create({ descricao: 'Internet', categoriaId: cat.id, valor: 100 })
    repos.receitasFixas.create({ descricao: 'Salário', valor: 1000 })
    repos.transporte.upsert({ mes: '2026-10', app: 'Uber', valor: 10 })
    repos.saldos.upsert({ bancoId: b.id, mes: '2026-10', saldo: 50 })
    repos.config.set({ multiplicadorReserva: 12 })

    apagarTodosOsDados(conexao)

    for (const lista of [repos.bancos.list(), repos.economias.list(), repos.contasFixas.list(), repos.receitasFixas.list(), repos.transporte.list(), repos.saldos.list()]) {
      expect(lista).toHaveLength(0)
    }
    expect(repos.config.get().multiplicadorReserva).toBe(6)
    expect(repos.categorias.list().map((c) => c.tipo).sort()).toEqual(['a_prazo', 'a_vista', 'assinatura'])
    expect(repos.bancos.create({ nome: 'Novo' }).id).toBe(1) // ids reiniciados
  })

  it('migração 0002 transforma caixinhas existentes em economias, sem perder dados', () => {
    const sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    sqlite.exec("CREATE TABLE _migracoes (tag TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))")
    for (const tag of ['0000_inicial', '0001_cor_banco']) {
      const sql = readFileSync(join(__dirname, '../src/core/db/migrations', `${tag}.sql`), 'utf8')
      for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) sqlite.exec(stmt)
      sqlite.prepare('INSERT INTO _migracoes (tag) VALUES (?)').run(tag)
    }
    sqlite.exec(`
      INSERT INTO banco (id, nome) VALUES (1, 'MP');
      INSERT INTO categoria (id, nome, tipo) VALUES (1, 'À vista', 'a_vista');
      INSERT INTO caixinha (id, banco_id, nome, tipo_valor, regra_calculo) VALUES (7, 1, 'Contas à vista', 'calculado', 'contas_a_vista');
      INSERT INTO conta_fixa (descricao, categoria_id, valor, caixinha_destino_id) VALUES ('Aluguel', 1, 1000, 7);
    `)

    expect(aplicarMigracoes(sqlite)).toContain('0002_economias')
    expect(sqlite.prepare('SELECT id, nome, destino FROM economia').all()).toEqual([{ id: 7, nome: 'Contas à vista', destino: 'caixinha' }])
    expect(sqlite.prepare('SELECT economia_destino_id AS e FROM conta_fixa').get()).toEqual({ e: 7 })
    // a chave estrangeira acompanha a tabela renomeada
    sqlite.exec('DELETE FROM economia WHERE id = 7')
    expect(sqlite.prepare('SELECT economia_destino_id AS e FROM conta_fixa').get()).toEqual({ e: null })
    sqlite.close()
  })

  it('migração 0003 troca o tipo de valor pelas contas vinculadas, mantendo os valores', () => {
    const sqlite = new Database(':memory:')
    sqlite.pragma('foreign_keys = ON')
    sqlite.exec("CREATE TABLE _migracoes (tag TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))")
    for (const tag of ['0000_inicial', '0001_cor_banco', '0002_economias']) {
      const sql = readFileSync(join(__dirname, '../src/core/db/migrations', `${tag}.sql`), 'utf8')
      for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) sqlite.exec(stmt)
      sqlite.prepare('INSERT INTO _migracoes (tag) VALUES (?)').run(tag)
    }
    sqlite.exec(`
      INSERT INTO banco (id, nome) VALUES (1, 'MP');
      INSERT INTO categoria (id, nome, tipo) VALUES (1, 'Assinatura', 'assinatura'), (2, 'À vista', 'a_vista'), (3, 'Outro', 'outro');
      INSERT INTO economia (id, banco_id, nome, tipo_valor, regra_calculo, valor_fixo) VALUES
        (1, 1, 'Fatura', 'calculado', 'fatura_cartao', NULL),
        (2, 1, 'Contas à vista', 'calculado', 'contas_a_vista', NULL),
        (3, 1, 'Reserva', 'fixo', NULL, 500);
      INSERT INTO conta_fixa (id, descricao, categoria_id, valor, economia_destino_id) VALUES
        (1, 'Streaming', 1, 10, NULL),
        (2, 'Aluguel', 2, 20, 2),
        (3, 'IPTU', 2, 30, NULL),
        (4, 'Antiga', 3, 40, 2),
        (5, 'Música', 1, 50, 3);
    `)

    expect(aplicarMigracoes(sqlite)).toEqual(['0003_economia_contas', '0004_contas_a_prazo', '0005_dia_vencimento', '0006_contas_pagas', '0007_extratos'])
    expect(sqlite.prepare("SELECT count(*) AS n FROM categoria WHERE tipo = 'a_prazo'").get()).toEqual({ n: 1 })
    expect(sqlite.prepare('SELECT id, incluir_transporte AS t, valor_fixo AS v FROM economia ORDER BY id').all()).toEqual([
      { id: 1, t: 1, v: null },
      { id: 2, t: 0, v: null },
      { id: 3, t: 0, v: 500 }
    ])
    // assinaturas vão para a "Fatura"; só continuam vinculadas as contas que já somavam
    expect(sqlite.prepare('SELECT id, economia_destino_id AS e FROM conta_fixa ORDER BY id').all()).toEqual([
      { id: 1, e: 1 },
      { id: 2, e: 2 },
      { id: 3, e: null },
      { id: 4, e: null },
      { id: 5, e: 1 }
    ])
    sqlite.close()
  })
})
