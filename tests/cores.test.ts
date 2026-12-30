import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { corAutomaticaBanco, corDoApp, corDoBanco, CORES_AUTOMATICAS, TONS_DESPESA } from '@shared/cores'
import { aplicarMigracoes } from '../src/core/db'
import inicial from '../src/core/db/migrations/0000_inicial.sql?raw'

describe('cor dos bancos', () => {
  it('usa a cor da marca para bancos conhecidos, ignorando acentos e maiúsculas', () => {
    expect(corAutomaticaBanco('Nubank')).toBe('#820ad1')
    expect(corAutomaticaBanco('MERCADO PAGO')).toBe('#00b1ea')
    expect(corAutomaticaBanco('Caixa Econômica')).toBe('#005ca9')
    expect(corAutomaticaBanco('Banco do Brasil')).toBe('#f9dd16')
    expect(corAutomaticaBanco('Itaú')).toBe('#ec7000')
  })

  it('banco desconhecido recebe uma cor estável derivada do nome', () => {
    const cor = corAutomaticaBanco('Cooperativa Local')
    expect(CORES_AUTOMATICAS).toContain(cor)
    expect(cor).not.toBe(corAutomaticaBanco('Nubank'))
    expect(corAutomaticaBanco('cooperativa local')).toBe(cor)
  })

  it('a cor escolhida tem prioridade; cor inválida cai na automática', () => {
    expect(corDoBanco({ nome: 'Nubank', cor: '#123456' })).toBe('#123456')
    expect(corDoBanco({ nome: 'Nubank', cor: null })).toBe('#820ad1')
    expect(corDoBanco({ nome: 'Nubank', cor: 'roxo' })).toBe('#820ad1')
  })
})

describe('cor dos aplicativos de transporte', () => {
  it('usa tons de vermelho distintos, também com mais apps do que tons', () => {
    expect(corDoApp('Uber', ['99', 'Uber'])).toBe(TONS_DESPESA[0])
    const apps = ['99', 'Cabify', 'InDrive', 'Uber']
    expect(new Set(apps.map((a) => corDoApp(a, apps))).size).toBe(4)
    const muitos = Array.from({ length: 9 }, (_, i) => `App ${i}`)
    for (const a of muitos) expect(TONS_DESPESA).toContain(corDoApp(a, muitos))
  })
})

describe('migração da cor do banco', () => {
  it('banco criado na versão anterior ganha a coluna sem perder dados', () => {
    const db = new Database(':memory:')
    // simula um banco da versão anterior: só a primeira migração aplicada
    db.exec(`CREATE TABLE _migracoes (tag TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))`)
    for (const stmt of inicial.split('--> statement-breakpoint')) if (stmt.trim()) db.exec(stmt)
    db.prepare("INSERT INTO _migracoes (tag) VALUES ('0000_inicial')").run()
    db.prepare("INSERT INTO banco (nome, ativo) VALUES ('Nubank', 1)").run()

    expect(aplicarMigracoes(db)).toEqual(['0001_cor_banco', '0002_economias', '0003_economia_contas', '0004_contas_a_prazo', '0005_dia_vencimento', '0006_contas_pagas', '0007_extratos'])
    expect(db.prepare('SELECT nome, ativo, cor FROM banco').all()).toEqual([{ nome: 'Nubank', ativo: 1, cor: null }])
    expect(aplicarMigracoes(db)).toEqual([]) // idempotente
  })
})
