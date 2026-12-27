import { criarDrive, type Drive, type FonteDeAcesso } from '../core/google/drive'
import { ErroSessao, requisitar, type Buscar } from '../core/google/http'
import { ErroNegocio } from '../core/repositories'

/** Só alcança os arquivos criados pelo próprio app. */
const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'
const URL_CONTA = 'https://www.googleapis.com/oauth2/v3/userinfo'
const LIMITE_LOGIN_MS = 5 * 60_000
/** Pede outro acesso com folga, para ele não vencer no meio de um envio. */
const FOLGA_MS = 5 * 60_000

export interface RespostaToken {
  access_token?: string
  expires_in?: number | string
  scope?: string
  error?: string
}

/** Abre a janela do Google. `email` pede o acesso dessa conta; sem ele, a pessoa escolhe a conta. */
export type PedirToken = (email?: string) => Promise<RespostaToken>

export interface Conta {
  id: string
  email: string
}

export interface GoogleWeb {
  auth: FonteDeAcesso & { login(): Promise<Conta>; cancelarLogin(): void; esquecerAcesso(): void }
  drive: Drive
}

/**
 * Login sem servidor: o acesso dura cerca de uma hora e fica só em memória. Quando falta, a janela do
 * Google abre de novo, por isso as operações com o Drive precisam partir de um clique.
 */
export function criarGoogleWeb(deps: { pedirToken: PedirToken; buscar: Buscar; contaAtiva: () => Conta | null }): GoogleWeb {
  const { pedirToken, buscar, contaAtiva } = deps
  let acesso: (Conta & { token: string; expiraEm: number }) | null = null
  let cancelar: (() => void) | null = null

  const pedir = async (email?: string): Promise<NonNullable<typeof acesso>> => {
    let limite: ReturnType<typeof setTimeout> | undefined
    const desistencia = new Promise<never>((_, falha) => {
      cancelar = () => falha(new ErroNegocio('Login cancelado.'))
      limite = setTimeout(() => falha(new ErroNegocio('O login demorou demais. Tente novamente.')), LIMITE_LOGIN_MS)
    })
    try {
      return await Promise.race([concluir(email), desistencia])
    } finally {
      clearTimeout(limite)
      cancelar = null
    }
  }
  const concluir = async (email?: string): Promise<NonNullable<typeof acesso>> => {
    const r = await pedirToken(email)
    if (r.error === 'access_denied') throw new ErroNegocio('O login com o Google não foi autorizado.')
    if (!r.access_token) {
      console.error('Login recusado pelo Google:', r.error)
      throw new ErroNegocio('O Google não concluiu o login. Tente novamente.')
    }
    // Na tela do Google dá para desmarcar cada permissão.
    if (!r.scope?.split(' ').includes(ESCOPO_DRIVE)) {
      throw new ErroNegocio('Para entrar, marque a permissão de acesso ao Google Drive na tela do Google.')
    }
    const resposta = await requisitar(buscar, URL_CONTA, { headers: { Authorization: `Bearer ${r.access_token}` } })
    const conta = (await resposta.json().catch(() => ({}))) as { sub?: string; email?: string }
    if (!resposta.ok || !conta.sub) throw new ErroNegocio('O Google não informou qual conta entrou. Tente novamente.')
    return { id: conta.sub, email: conta.email ?? 'Conta Google', token: r.access_token, expiraEm: Date.now() + Number(r.expires_in ?? 3600) * 1000 - FOLGA_MS }
  }

  const auth: GoogleWeb['auth'] = {
    /** Não grava nada: quem chama decide o que fazer com a conta. */
    async login() {
      const novo = await pedir()
      acesso = novo
      return { id: novo.id, email: novo.email }
    },
    cancelarLogin: () => cancelar?.(),
    async tokenDeAcesso(recusado = false) {
      const conta = contaAtiva()
      if (!conta) throw new ErroSessao('Entre com a sua conta Google para usar o Google Drive.')
      if (recusado) {
        acesso = null // outra janela, agora longe do clique, seria bloqueada pelo navegador
        throw new ErroSessao('O acesso à sua conta Google expirou ou foi revogado. Tente de novo para renová-lo.')
      }
      if (acesso?.id === conta.id && Date.now() < acesso.expiraEm) return acesso.token
      const novo = await pedir(conta.email)
      // com outra conta, os dados desta iriam para o Drive errado
      if (novo.id !== conta.id) throw new ErroNegocio(`Você escolheu ${novo.email}, mas está usando os dados de ${conta.email}. Tente de novo com essa conta ou saia dela em Configurações.`)
      acesso = novo
      return novo.token
    },
    esquecerAcesso() {
      acesso = null
    }
  }
  return { auth, drive: criarDrive({ auth, buscar }) }
}

// ---- Google Identity Services -------------------------------------------------
interface Gsi {
  initTokenClient(c: {
    client_id: string
    scope: string
    prompt: string
    login_hint?: string
    callback: (r: RespostaToken) => void
    error_callback: (e: { type: string }) => void
  }): { requestAccessToken(): void }
}

/** O login do Google no navegador. O script é carregado já, porque a janela precisa abrir logo após o clique. */
export function criarPedirToken(clientId: string): PedirToken {
  let script: Promise<Gsi> | null = null
  const carregar = (): Promise<Gsi> =>
    (script ??= new Promise<Gsi>((ok, falha) => {
      const s = document.createElement('script')
      s.src = 'https://accounts.google.com/gsi/client'
      s.onload = () => ok((window as unknown as { google: { accounts: { oauth2: Gsi } } }).google.accounts.oauth2)
      s.onerror = () => {
        s.remove()
        script = null // sem internet agora; tenta de novo no próximo clique
        falha(new ErroNegocio('Não foi possível abrir o login do Google. Verifique sua internet e tente novamente.'))
      }
      document.head.append(s)
    }))
  carregar().catch(() => {})

  return async (email) => {
    const gsi = await carregar()
    return new Promise((ok, falha) => {
      gsi
        .initTokenClient({
          client_id: clientId,
          scope: `openid email ${ESCOPO_DRIVE}`,
          prompt: email ? '' : 'select_account',
          login_hint: email,
          callback: ok,
          error_callback: ({ type }) =>
            falha(
              new ErroNegocio(
                type === 'popup_failed_to_open'
                  ? 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.'
                  : 'A janela do Google foi fechada antes de concluir o login.'
              )
            )
        })
        .requestAccessToken()
    })
  }
}
