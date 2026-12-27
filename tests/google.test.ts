import Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarContexto, type Contexto } from '../src/core/contexto'
import { criarAuth } from '../src/main/google/auth'
import { criarDrive } from '../src/core/google/drive'
import { criarEstado } from '../src/main/google/estado'
import { criarIntegracao } from '../src/main/google/integracao'

const ESCOPO = 'openid email https://www.googleapis.com/auth/drive.file'
const resposta = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(corpo), { status, headers })

/** Google de mentira: OAuth e Drive em memória, no nível do HTTP. */
class GoogleFalso {
  conta = { sub: '111', email: 'ana@exemplo.com' }
  escopo = ESCOPO
  desafio = ''
  acessos = new Set<string>()
  revogado = false
  semInternet = false
  semEspaco = false
  recusarPlanilha = false
  cortarDownload = false
  renovacoes = 0
  pastas: string[] = []
  arquivos = new Map<string, { conteudo: Buffer; revisao: number; pasta: string; qual: string }>()

  meta(id: string) {
    const a = this.arquivos.get(id)!
    return { id, modifiedTime: '2026-12-27T12:00:00.000Z', size: String(a.conteudo.length), sha256Checksum: createHash('sha256').update(a.conteudo).digest('hex'), headRevisionId: `r${a.revisao}` }
  }
  novoAcesso() {
    const token = `acesso-${this.acessos.size + 1}`
    this.acessos.add(token)
    return token
  }

  /** Faz o papel do navegador: a pessoa autoriza e o Google volta para o endereço local. */
  navegador = async (url: string, resultado: Record<string, string> = { code: 'codigo' }) => {
    const p = new URL(url).searchParams
    this.desafio = p.get('code_challenge')!
    const volta = (q: Record<string, string>) => fetch(`${p.get('redirect_uri')}/?${new URLSearchParams(q)}`)
    expect((await volta({ code: 'forjado', state: 'outro' })).status).toBe(404) // resposta de outro login é ignorada
    await volta({ state: p.get('state')!, ...resultado })
  }

  buscar = async (url: string, init: RequestInit = {}): Promise<Response> => {
    if (this.semInternet) throw new TypeError('fetch failed')
    const u = new URL(url)
    if (u.host === 'oauth2.googleapis.com') {
      const c = new URLSearchParams(String(init.body))
      if (c.get('grant_type') === 'authorization_code') {
        expect(createHash('sha256').update(c.get('code_verifier')!).digest('base64url')).toBe(this.desafio)
        const id = Buffer.from(JSON.stringify(this.conta)).toString('base64url')
        return resposta({ access_token: this.novoAcesso(), refresh_token: `refresh-${this.conta.sub}`, expires_in: 3600, id_token: `x.${id}.y`, scope: this.escopo })
      }
      this.renovacoes++
      return this.revogado ? resposta({ error: 'invalid_grant' }, 400) : resposta({ access_token: this.novoAcesso(), expires_in: 3600 })
    }
    if (!this.acessos.has((init.headers as Record<string, string>).Authorization.replace('Bearer ', ''))) return resposta({}, 401)
    if (u.pathname.startsWith('/upload/')) {
      if (this.semEspaco) return resposta({ error: { errors: [{ reason: 'storageQuotaExceeded' }] } }, 403)
      const id = init.method === 'PATCH' ? u.pathname.split('/').at(-1)! : 'novo'
      const m = JSON.parse(String(init.body))
      const qual = m.appProperties?.conteudo ?? this.arquivos.get(id)!.qual
      if (this.recusarPlanilha && qual === 'planilha') return resposta({}, 500)
      return resposta({}, 200, { location: `https://envio.exemplo/${id}?pasta=${m.parents?.[0] ?? ''}&qual=${qual}` })
    }
    if (u.host === 'envio.exemplo') {
      const novo = u.pathname === '/novo'
      const id = novo ? `arq${this.arquivos.size + 1}` : u.pathname.slice(1)
      const anterior = this.arquivos.get(id)
      this.arquivos.set(id, { conteudo: Buffer.from(init.body as Uint8Array), revisao: (anterior?.revisao ?? 0) + 1, pasta: anterior?.pasta ?? u.searchParams.get('pasta')!, qual: u.searchParams.get('qual')! })
      return resposta(this.meta(id))
    }
    if (u.searchParams.get('alt') === 'media') {
      const { conteudo } = this.arquivos.get(u.pathname.split('/').at(-1)!)!
      return new Response(new Uint8Array(this.cortarDownload ? conteudo.subarray(0, 1000) : conteudo))
    }
    if (init.method === 'POST') {
      this.pastas.push(JSON.parse(String(init.body)).name)
      return resposta({ id: 'pasta1' })
    }
    const qual = u.searchParams.get('q')!.match(/value='(\w+)'/)?.[1]
    if (qual) return resposta({ files: [...this.arquivos].filter(([, a]) => a.qual === qual).map(([id]) => this.meta(id)) })
    return resposta({ files: this.pastas.map(() => ({ id: 'pasta1' })) })
  }
}

let raiz: string
let google: GoogleFalso
const abertos: Contexto[] = []

/** Um computador com o app instalado (pasta de dados própria), usando o mesmo Google. */
function computador(nome: string) {
  const pasta = mkdtempSync(join(raiz, nome))
  const estado = criarEstado(join(pasta, 'google.json'), { cifrar: async (t) => Buffer.from(t).toString('base64'), decifrar: async (t) => Buffer.from(t, 'base64').toString() })
  const auth = criarAuth({ credenciais: { clientId: 'id', clientSecret: 's' }, estado, buscar: google.buscar, abrirNavegador: (u) => google.navegador(u) })
  const ctx = criarContexto(join(pasta, estado.ativa()?.banco ?? 'financeiro.db'))
  abertos.push(ctx)
  const app = criarIntegracao(ctx, { estado, auth, drive: criarDrive({ auth, buscar: google.buscar }) }, () => join(pasta, 'backups'))
  const bancos = () => ctx.repos.bancos.list().map((b) => b.nome)
  return { pasta, ctx, app, auth, estado, bancos }
}

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'cf-teste-'))
  google = new GoogleFalso()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  for (const c of abertos.splice(0)) if (c.conexao.sqlite.open) c.conexao.sqlite.close()
  rmSync(raiz, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('login com o Google', () => {
  it('entra, guarda a sessão cifrada e a mantém ao reabrir sem internet', async () => {
    const pc = computador('a')
    expect(await pc.app.sessao()).toEqual({ configurado: true, email: null, visitante: false, precisaEntrarDeNovo: false, ultimaSincronizacao: null })
    expect(await pc.app.entrar()).toMatchObject({ email: 'ana@exemplo.com', precisaEntrarDeNovo: false })
    const salvo = readFileSync(join(pc.pasta, 'google.json'), 'utf8')
    expect(salvo).not.toContain('refresh-111')
    google.semInternet = true
    const relido = criarEstado(join(pc.pasta, 'google.json'), { cifrar: async (t) => t, decifrar: async (t) => Buffer.from(t, 'base64').toString() })
    expect(relido.ativa()?.email).toBe('ana@exemplo.com')
    expect(await relido.token()).toBe('refresh-111')
  })

  it('recusa, falta de permissão e cancelamento não deixam sessão', async () => {
    const pc = computador('a')
    const normal = google.navegador
    google.navegador = (u) => normal(u, { error: 'access_denied' })
    await expect(pc.app.entrar()).rejects.toThrow('não foi autorizado')
    google.navegador = normal
    google.escopo = 'openid email'
    await expect(pc.app.entrar()).rejects.toThrow('marque a permissão')
    google.navegador = async () => void setTimeout(() => pc.app.cancelarLogin(), 5)
    await expect(pc.app.entrar()).rejects.toThrow('cancelado')
    expect((await pc.app.sessao()).email).toBeNull()
  })

  it('cada conta tem o seu banco; a primeira fica com os dados que já existiam', async () => {
    const pc = computador('a')
    pc.ctx.repos.bancos.create({ nome: 'Da Ana' })
    await pc.app.entrar()
    expect(pc.bancos()).toEqual(['Da Ana'])
    await pc.app.sair()
    expect((await pc.app.sessao()).email).toBeNull()

    google.conta = { sub: '222', email: 'bia@exemplo.com' }
    await pc.app.entrar()
    expect(pc.bancos()).toEqual([])
    pc.ctx.repos.bancos.create({ nome: 'Da Bia' })

    await pc.app.sair()
    google.conta = { sub: '111', email: 'ana@exemplo.com' }
    await pc.app.entrar()
    expect(pc.bancos()).toEqual(['Da Ana'])
  })

  it('visitante usa o app sem login, e os dados dele passam para a primeira conta que entrar', async () => {
    const pc = computador('a')
    google.semInternet = true
    expect(await pc.app.entrarComoVisitante()).toMatchObject({ visitante: true, email: null })
    pc.ctx.repos.bancos.create({ nome: 'Do visitante' })
    google.semInternet = false
    expect(await pc.app.entrar()).toMatchObject({ visitante: false, email: 'ana@exemplo.com' })
    expect(pc.bancos()).toEqual(['Do visitante'])

    // depois disso, um visitante não vê os dados da conta (nem o contrário)
    await pc.app.sair()
    expect(await pc.app.sessao()).toMatchObject({ visitante: false, email: null })
    await pc.app.entrarComoVisitante()
    expect(pc.bancos()).toEqual([])
    pc.ctx.repos.bancos.create({ nome: 'Outro visitante' })
    await pc.app.entrar()
    expect(pc.bancos()).toEqual(['Do visitante'])
  })

  it('sem credenciais no build, informa que não está configurado', async () => {
    const { ctx } = computador('a')
    const app = criarIntegracao(ctx, null, () => raiz)
    expect((await app.sessao()).configurado).toBe(false)
    await expect(app.sincronizar()).rejects.toThrow('não está configurada')
  })

  it('arquivo de contas corrompido é posto de lado', () => {
    const caminho = join(raiz, 'google.json')
    writeFileSync(caminho, '{')
    expect(criarEstado(caminho, { cifrar: async (t) => t, decifrar: async (t) => t }).ativa()).toBeNull()
    expect(existsSync(`${caminho}.invalido`)).toBe(true)
  })
})

describe('sincronização com o Google Drive', () => {
  it('envia sempre para o mesmo arquivo e outro computador o recupera', async () => {
    const a = computador('a')
    await a.app.entrar()
    a.ctx.repos.bancos.create({ nome: 'Nubank' })
    expect(await a.app.sincronizar()).toEqual({ status: 'ok' })
    a.ctx.repos.bancos.create({ nome: 'Inter' })
    expect(await a.app.sincronizar()).toEqual({ status: 'ok' })
    expect(google.pastas).toEqual(['Controle Financeiro'])
    expect([...google.arquivos.values()]).toMatchObject([
      { qual: 'banco', revisao: 2, pasta: 'pasta1' },
      { qual: 'planilha', revisao: 2, pasta: 'pasta1' }
    ])
    expect((await a.app.sessao()).ultimaSincronizacao).not.toBeNull()

    const b = computador('b')
    await b.app.entrar()
    b.ctx.repos.bancos.create({ nome: 'Só do B' })
    const dados = (await b.app.consultar())!
    await b.app.recuperar(dados.revisao)
    expect(b.bancos()).toEqual(['Inter', 'Nubank'])
    // os dados anteriores ficam na cópia de segurança
    const [copia] = readdirSync(join(b.pasta, 'backups'))
    const db = new Database(join(b.pasta, 'backups', copia), { readonly: true })
    expect(db.prepare('SELECT nome FROM banco').all()).toEqual([{ nome: 'Só do B' }])
    db.close()
    expect(await b.app.sincronizar()).toEqual({ status: 'ok' }) // depois de recuperar não há conflito
  })

  it('falha só na planilha é avisada, sem perder o envio dos dados', async () => {
    const pc = computador('a')
    await pc.app.entrar()
    google.recusarPlanilha = true
    expect(await pc.app.sincronizar()).toEqual({ status: 'ok', erroPlanilha: expect.stringContaining('não respondeu') })
    expect((await pc.app.sessao()).ultimaSincronizacao).not.toBeNull()
    google.recusarPlanilha = false
    expect(await pc.app.sincronizar()).toEqual({ status: 'ok' }) // sem conflito
    expect([...google.arquivos.values()].map((a) => a.qual)).toEqual(['banco', 'planilha'])
  })

  it('avisa do conflito e só substitui a revisão confirmada', async () => {
    const a = computador('a')
    const b = computador('b')
    await a.app.entrar()
    await b.app.entrar()
    await a.app.sincronizar()
    expect(await b.app.sincronizar()).toMatchObject({ status: 'conflito', revisao: 'r1' })
    await a.app.sincronizar()
    expect(await b.app.sincronizar('r1')).toMatchObject({ status: 'conflito', revisao: 'r2' }) // mudou de novo enquanto decidia
    expect(await b.app.sincronizar('r2')).toEqual({ status: 'ok' })
    expect(await a.app.sincronizar()).toMatchObject({ status: 'conflito', revisao: 'r3' })
  })

  it('download incompleto, arquivo inválido ou de versão mais nova não mexem nos dados', async () => {
    const pc = computador('a')
    await pc.app.entrar()
    pc.ctx.repos.bancos.create({ nome: 'Nubank' })
    await pc.app.sincronizar()
    const arquivo = [...google.arquivos.values()][0]

    google.cortarDownload = true
    await expect(pc.app.recuperar('r1')).rejects.toThrow('não foi concluído')
    google.cortarDownload = false

    const novo = join(raiz, 'novo.db')
    writeFileSync(novo, arquivo.conteudo)
    const db = new Database(novo)
    db.exec("INSERT INTO _migracoes (tag) VALUES ('9999_futuro')")
    db.pragma('wal_checkpoint(TRUNCATE)')
    db.close()
    arquivo.conteudo = readFileSync(novo)
    await expect(pc.app.recuperar('r1')).rejects.toThrow('versão mais nova')

    arquivo.conteudo = Buffer.from('não é um banco')
    await expect(pc.app.recuperar('r1')).rejects.toThrow('não é um backup válido')
    await expect(pc.app.recuperar('r0')).rejects.toThrow('mudaram')
    expect(pc.bancos()).toEqual(['Nubank'])
  })

  it('renova o acesso recusado e, se ele foi revogado, pede novo login sem bloquear o app', async () => {
    const pc = computador('a')
    await pc.app.entrar()
    google.acessos.clear()
    expect(await pc.app.sincronizar()).toEqual({ status: 'ok' })
    expect(google.renovacoes).toBe(1)

    google.acessos.clear()
    google.revogado = true
    await expect(pc.app.sincronizar()).rejects.toThrow('Entre de novo')
    expect(await pc.app.sessao()).toMatchObject({ email: 'ana@exemplo.com', precisaEntrarDeNovo: true })
    google.revogado = false
    expect(await pc.app.entrar()).toMatchObject({ precisaEntrarDeNovo: false })
    expect(await pc.app.sincronizar()).toEqual({ status: 'ok' })
  })

  it('sem internet ou sem espaço, explica o problema e libera nova tentativa', async () => {
    const pc = computador('a')
    await pc.app.entrar()
    google.semInternet = true
    await expect(pc.app.sincronizar()).rejects.toThrow('Verifique sua internet')
    google.semInternet = false
    google.semEspaco = true
    await expect(pc.app.sincronizar()).rejects.toThrow('sem espaço')
    google.semEspaco = false
    const primeira = pc.app.sincronizar()
    await expect(pc.app.consultar()).rejects.toThrow('Aguarde')
    expect(await primeira).toEqual({ status: 'ok' })
  })
})
