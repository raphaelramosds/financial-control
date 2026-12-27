import { ErroNegocio } from '../repositories'

export type Buscar = (url: string, init?: RequestInit) => Promise<Response>

/** A conta precisa entrar de novo: o acesso foi revogado, expirou ou não pôde ser lido. */
export class ErroSessao extends ErroNegocio {
  constructor(mensagem = 'O acesso à sua conta Google expirou ou foi revogado. Entre de novo em Configurações → Google Drive.') {
    super(mensagem)
  }
}

const TEMPO_LIMITE_MS = 30_000

/** fetch com tempo limite; falha de rede vira uma mensagem para o usuário. */
export async function requisitar(buscar: Buscar, url: string, init: RequestInit = {}, limiteMs = TEMPO_LIMITE_MS): Promise<Response> {
  try {
    return await buscar(url, { ...init, signal: AbortSignal.timeout(limiteMs) })
  } catch (e) {
    console.error('Falha de rede com o Google:', e instanceof Error ? e.message : e)
    throw new ErroNegocio('Não foi possível falar com o Google. Verifique sua internet e tente novamente.')
  }
}
