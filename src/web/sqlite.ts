import initSqlJs, { type Database as BancoSqlJs, type SqlJsStatic, type SqlValue } from 'sql.js'

/**
 * SQLite em WebAssembly com a parte da API do better-sqlite3 que o app usa. No build web o Vite troca
 * 'better-sqlite3' por este módulo, e o banco, as migrações e os repositórios rodam sem alteração.
 * O banco vive na memória: `arquivos` faz o papel do disco, e quem usa decide onde persistir os bytes.
 */
let SQL: SqlJsStatic | null = null

/** Carrega o WebAssembly. Precisa terminar antes de abrir qualquer banco. */
export async function iniciarSqlite(localizar?: (arquivo: string) => string): Promise<void> {
  SQL ??= await initSqlJs(localizar ? { locateFile: localizar } : undefined)
}

export const arquivos = new Map<string, Uint8Array>()

/**
 * O app desktop grava em modo WAL, que o SQLite em memória não consegue abrir. Os bytes 18 e 19 do
 * cabeçalho dizem o modo (2 = WAL, 1 = normal); num arquivo completo, sem -wal ao lado, basta trocá-los.
 */
function semWal(bytes: Uint8Array): Uint8Array {
  if (bytes[18] !== 2 && bytes[19] !== 2) return bytes
  const copia = bytes.slice()
  copia[18] = copia[19] = 1
  return copia
}

/** Acrescenta aos erros o `code` que o better-sqlite3 daria. */
function traduzir<T>(fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    if (e instanceof Error) {
      if (e.message.includes('UNIQUE constraint failed')) Object.assign(e, { code: 'SQLITE_CONSTRAINT_UNIQUE' })
      if (e.message.includes('FOREIGN KEY constraint failed')) Object.assign(e, { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })
    }
    throw e
  }
}

class Comando {
  #emLista = false
  constructor(
    private readonly banco: BancoSqlJs,
    private readonly sql: string
  ) {}

  raw(): this {
    this.#emLista = true
    return this
  }

  /** O comando é liberado a cada uso: o sql.js não tem coleta automática, e exportar o banco invalida os abertos. */
  #ler(params: SqlValue[], limite: number): unknown[] {
    return traduzir(() => {
      const st = this.banco.prepare(this.sql)
      try {
        st.bind(params)
        const linhas: unknown[] = []
        while (linhas.length < limite && st.step()) linhas.push(this.#emLista ? st.get() : st.getAsObject())
        return linhas
      } finally {
        st.free()
      }
    })
  }

  all = (...params: SqlValue[]): unknown[] => this.#ler(params, Infinity)
  get = (...params: SqlValue[]): unknown => this.#ler(params, 1)[0]
  run = (...params: SqlValue[]): { changes: number; lastInsertRowid: number } => {
    this.#ler(params, Infinity)
    const changes = this.banco.getRowsModified()
    return { changes, lastInsertRowid: Number(this.banco.exec('SELECT last_insert_rowid()')[0].values[0][0]) }
  }
}

export default class Database {
  open = true
  readonly #banco: BancoSqlJs
  #nivel = 0

  constructor(
    readonly name = ':memory:',
    opcoes: { readonly?: boolean; fileMustExist?: boolean } = {}
  ) {
    if (!SQL) throw new Error('iniciarSqlite() não foi chamado.')
    const bytes = arquivos.get(name)
    if (!bytes && (opcoes.fileMustExist || opcoes.readonly)) throw new Error('Arquivo não encontrado.')
    this.#banco = new SQL.Database(bytes && semWal(bytes))
  }

  prepare(sql: string): Comando {
    return new Comando(this.#banco, sql)
  }

  exec(sql: string): this {
    traduzir(() => this.#banco.exec(sql))
    return this
  }

  pragma(texto: string, { simple = false } = {}): unknown {
    const linhas = this.prepare(`PRAGMA ${texto}`).all() as Record<string, unknown>[]
    return simple ? Object.values(linhas[0] ?? {})[0] : linhas
  }

  /** Aninhada, vira um savepoint, como no better-sqlite3. */
  transaction<A extends unknown[], R>(fn: (...args: A) => R) {
    const executar = (inicio: string) => (...args: A): R => {
      const ponto = `_t${this.#nivel}`
      const externa = this.#nivel === 0
      this.exec(externa ? inicio : `SAVEPOINT ${ponto}`)
      this.#nivel++
      try {
        const r = fn(...args)
        this.exec(externa ? 'COMMIT' : `RELEASE ${ponto}`)
        return r
      } catch (e) {
        this.exec(externa ? 'ROLLBACK' : `ROLLBACK TO ${ponto}; RELEASE ${ponto}`)
        throw e
      } finally {
        this.#nivel--
      }
    }
    const padrao = executar('BEGIN')
    return Object.assign(padrao, { deferred: padrao, immediate: executar('BEGIN IMMEDIATE'), exclusive: executar('BEGIN EXCLUSIVE') })
  }

  /** O banco inteiro, no mesmo formato .db do desktop. */
  serialize(): Uint8Array {
    if (this.#nivel > 0) throw new Error('Não é possível exportar o banco durante uma transação.')
    const chaves = this.pragma('foreign_keys', { simple: true })
    const bytes = this.#banco.export()
    this.pragma(`foreign_keys = ${chaves ? 'ON' : 'OFF'}`) // o export reabre o banco e perde esta opção
    return bytes
  }

  async backup(destino: string): Promise<void> {
    arquivos.set(destino, this.serialize())
  }

  close(): this {
    if (this.open) this.#banco.close()
    this.open = false
    return this
  }
}

export type SqliteWeb = Database
