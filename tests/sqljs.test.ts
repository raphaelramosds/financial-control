import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type Nativo from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { criarContexto } from '../src/core/contexto'
import { ErroNegocio } from '../src/core/repositories'
import Database, { arquivos } from '../src/web/sqlite'

// Só na web: aqui 'better-sqlite3' é o adaptador, então o driver do desktop é carregado por fora.
const Desktop = createRequire(import.meta.url)('better-sqlite3') as typeof Nativo

let pasta: string
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'cf-sqljs-'))
  arquivos.clear()
})
afterEach(() => rmSync(pasta, { recursive: true, force: true }))

const exportar = (ctx: ReturnType<typeof criarContexto>): Uint8Array => (ctx.conexao.sqlite as unknown as Database).serialize()

describe('banco no navegador (sql.js)', () => {
  it('os testes usam mesmo o sql.js', () => {
    expect(criarContexto('a.db').conexao.sqlite).toBeInstanceOf(Database)
  })

  it('exporta e reabre sem perder dados, e continua validando chaves estrangeiras depois de exportar', () => {
    const ctx = criarContexto('a.db')
    const banco = ctx.repos.bancos.create({ nome: 'Nubank', ativo: true, cor: null })
    ctx.repos.economias.create({ bancoId: banco.id, destino: 'conta', nome: 'Reserva', percentualCdi: 100, observacoes: 'ação', contaIds: [], incluirTransporte: false, valorFixo: 12345 })
    arquivos.set('b.db', exportar(ctx))
    expect(() => ctx.repos.bancos.remove(banco.id)).toThrow(ErroNegocio)

    const outro = criarContexto('b.db')
    expect(outro.repos.economias.list()).toEqual(ctx.repos.economias.list())
    expect(outro.resumo.orcamento()).toEqual(ctx.resumo.orcamento())
  })

  it('abre um banco do desktop (WAL), e o desktop abre o banco da web', async () => {
    const semente = criarContexto('semente.db')
    semente.repos.bancos.create({ nome: 'Itaú', ativo: true, cor: null })
    const origem = join(pasta, 'desktop.db')
    writeFileSync(origem, exportar(semente))

    const desktop = new Desktop(origem)
    expect(desktop.pragma('journal_mode = WAL', { simple: true })).toBe('wal')
    desktop.prepare("INSERT INTO banco (nome) VALUES ('Inter')").run()
    await desktop.backup(join(pasta, 'copia.db'))
    desktop.close()

    const bytes = readFileSync(join(pasta, 'copia.db'))
    expect(bytes[18]).toBe(2) // a cópia do desktop vem marcada como WAL
    arquivos.set('web.db', bytes)
    const web = criarContexto('web.db')
    expect(web.repos.bancos.list().map((b) => b.nome)).toEqual(['Inter', 'Itaú'])
    web.repos.bancos.create({ nome: 'Caixa', ativo: true, cor: null })

    const volta = join(pasta, 'volta.db')
    writeFileSync(volta, exportar(web))
    const conferido = new Desktop(volta)
    expect(conferido.pragma('integrity_check', { simple: true })).toBe('ok')
    expect(conferido.prepare('SELECT nome FROM banco ORDER BY nome').pluck().all()).toEqual(['Caixa', 'Inter', 'Itaú'])
    conferido.close()
  })
})
