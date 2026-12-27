import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { ErroNegocio } from '../../core/repositories'
import type { EstadoGoogle } from './estado'
import { ErroSessao, requisitar, type Buscar } from '../../core/google/http'

const URL_LOGIN = 'https://accounts.google.com/o/oauth2/v2/auth'
const URL_TOKEN = 'https://oauth2.googleapis.com/token'
/** Só alcança os arquivos criados pelo próprio app. */
const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'
const LIMITE_LOGIN_MS = 5 * 60_000

export interface Credenciais {
  clientId: string
  /** Em apps de desktop o Google não trata este valor como confidencial; quem protege o login é o PKCE. */
  clientSecret: string
}

interface RespostaToken {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  id_token?: string
  scope?: string
  error?: string
}

export interface LoginConcluido {
  id: string
  email: string
  refreshToken: string
}

const base64url = (b: Buffer): string => b.toString('base64url')

const pagina = (titulo: string, texto: string): string =>
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Controle Financeiro</title></head><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;height:90vh;margin:0;color:#334155"><div style="text-align:center"><h1 style="font-size:20px">${titulo}</h1><p>${texto}</p></div></body></html>`

/** Espera o navegador voltar em 127.0.0.1 com o código do login. */
function esperarCodigo(estadoEsperado: string, sinal: AbortSignal, aoOuvir: (redirectUri: string) => void): Promise<{ codigo: string; redirectUri: string }> {
  return new Promise((resolver, rejeitar) => {
    let redirectUri = ''
    const servidor = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const responder = (status: number, titulo: string, texto: string): void => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
        res.end(pagina(titulo, texto))
      }
      // Ignora o que não for a resposta deste login (favicon, outro programa local, aba antiga).
      if (url.pathname !== '/' || url.searchParams.get('state') !== estadoEsperado) return responder(404, 'Página não encontrada', 'Volte ao aplicativo e tente entrar de novo.')
      const codigo = url.searchParams.get('code')
      if (codigo) {
        responder(200, 'Tudo certo!', 'Pode fechar esta aba e voltar ao Controle Financeiro.')
        encerrar(() => resolver({ codigo, redirectUri }))
      } else {
        responder(200, 'Login não concluído', 'Volte ao Controle Financeiro para tentar de novo.')
        encerrar(() => rejeitar(new ErroNegocio('O login com o Google não foi autorizado.')))
      }
    })
    const encerrar = (concluir: () => void): void => {
      clearTimeout(limite)
      sinal.removeEventListener('abort', aoCancelar)
      servidor.close()
      concluir()
    }
    const aoCancelar = (): void => encerrar(() => rejeitar(new ErroNegocio('Login cancelado.')))
    const limite = setTimeout(() => encerrar(() => rejeitar(new ErroNegocio('O login demorou demais. Tente novamente.'))), LIMITE_LOGIN_MS)
    sinal.addEventListener('abort', aoCancelar)
    servidor.on('error', (e) => encerrar(() => rejeitar(e)))
    servidor.listen(0, '127.0.0.1', () => {
      redirectUri = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
      aoOuvir(redirectUri)
    })
  })
}

export function criarAuth(deps: { credenciais: Credenciais; estado: EstadoGoogle; buscar: Buscar; abrirNavegador: (url: string) => Promise<void> }) {
  const { credenciais, estado, buscar, abrirNavegador } = deps
  let acesso: { token: string; expiraEm: number } | null = null
  let emAndamento: AbortController | null = null

  const pedirToken = async (campos: Record<string, string>): Promise<{ ok: boolean; corpo: RespostaToken }> => {
    const r = await requisitar(buscar, URL_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: credenciais.clientId, client_secret: credenciais.clientSecret, ...campos }).toString()
    })
    return { ok: r.ok, corpo: (await r.json().catch(() => ({}))) as RespostaToken }
  }
  const guardarAcesso = (r: RespostaToken): string => {
    // renova um minuto antes de vencer
    acesso = { token: r.access_token!, expiraEm: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 }
    return acesso.token
  }

  return {
    /** Abre o login no navegador e espera a resposta. Não grava nada: quem chama decide o que fazer com a conta. */
    async login(): Promise<LoginConcluido> {
      emAndamento?.abort()
      const controle = (emAndamento = new AbortController())
      try {
        const verificador = base64url(randomBytes(32))
        const state = base64url(randomBytes(16))
        const { codigo, redirectUri } = await esperarCodigo(state, controle.signal, (uri) => {
          const url = new URL(URL_LOGIN)
          url.search = new URLSearchParams({
            client_id: credenciais.clientId,
            redirect_uri: uri,
            response_type: 'code',
            scope: `openid email ${ESCOPO_DRIVE}`,
            code_challenge: base64url(createHash('sha256').update(verificador).digest()),
            code_challenge_method: 'S256',
            state,
            access_type: 'offline',
            prompt: 'select_account consent' // consent: garante um refresh token a cada login
          }).toString()
          abrirNavegador(url.toString()).catch((e) => {
            console.error(e)
            controle.abort()
          })
        })
        const { ok, corpo } = await pedirToken({ grant_type: 'authorization_code', code: codigo, code_verifier: verificador, redirect_uri: redirectUri })
        if (!ok || !corpo.access_token || !corpo.refresh_token || !corpo.id_token) {
          console.error('Login recusado pelo Google:', corpo.error)
          throw new ErroNegocio('O Google não concluiu o login. Tente novamente.')
        }
        // Na tela do Google dá para desmarcar cada permissão.
        if (!corpo.scope?.split(' ').includes(ESCOPO_DRIVE)) {
          throw new ErroNegocio('Para entrar, marque a permissão de acesso ao Google Drive na tela do Google.')
        }
        // O id_token veio direto do Google por HTTPS, então não é preciso conferir a assinatura.
        const dados = JSON.parse(Buffer.from(corpo.id_token.split('.')[1] ?? '', 'base64url').toString('utf8')) as { sub: string; email?: string }
        guardarAcesso(corpo)
        return { id: dados.sub, email: dados.email ?? 'Conta Google', refreshToken: corpo.refresh_token }
      } finally {
        if (emAndamento === controle) emAndamento = null
      }
    },
    cancelarLogin: () => emAndamento?.abort(),
    /** Token de acesso válido, renovado quando preciso. */
    async tokenDeAcesso(forcar = false): Promise<string> {
      if (acesso && !forcar && Date.now() < acesso.expiraEm) return acesso.token
      acesso = null
      const refresh = await estado.token()
      if (!refresh) throw new ErroSessao()
      const { ok, corpo } = await pedirToken({ grant_type: 'refresh_token', refresh_token: refresh })
      if (ok && corpo.access_token) return guardarAcesso(corpo)
      if (corpo.error === 'invalid_grant') {
        estado.esquecerToken()
        throw new ErroSessao()
      }
      console.error('Falha ao renovar o acesso ao Google:', corpo.error)
      throw new ErroNegocio('O Google não respondeu como esperado. Tente novamente em alguns minutos.')
    },
    esquecerAcesso(): void {
      acesso = null
    }
  }
}

export type Auth = ReturnType<typeof criarAuth>
