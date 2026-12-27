import { createHash } from 'node:crypto'
import { expect } from 'vitest'

const ESCOPO = 'openid email https://www.googleapis.com/auth/drive.file'
const resposta = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(corpo), { status, headers })

/** Google de mentira, para o desktop e a web: OAuth e Drive em memória, no nível do HTTP. */
export class GoogleFalso {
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

  /** Faz o papel da janela do Google na web. */
  pedidos: (string | undefined)[] = []
  janela = async (email?: string) => {
    this.pedidos.push(email)
    return { access_token: this.novoAcesso(), expires_in: 3600, scope: this.escopo }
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
    if (u.pathname.endsWith('/userinfo')) return resposta(this.conta)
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
