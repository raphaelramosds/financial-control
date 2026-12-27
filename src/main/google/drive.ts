import { createHash } from 'node:crypto'
import { ErroNegocio } from '../repositories'
import type { Auth } from './auth'
import { ErroSessao, requisitar, type Buscar } from './http'

const API = 'https://www.googleapis.com/drive/v3/files'
const API_ENVIO = 'https://www.googleapis.com/upload/drive/v3/files'
const TIPO_PASTA = 'application/vnd.google-apps.folder'
const CAMPOS = 'id,modifiedTime,size,md5Checksum,headRevisionId'
const LIMITE_TRANSFERENCIA_MS = 5 * 60_000

export const PASTA_DRIVE = 'Controle Financeiro'

/** Arquivos que o app mantém no Drive; `conteudo` os identifica mesmo que a pessoa os mova ou renomeie. */
const ARQUIVOS = {
  banco: { nome: 'financeiro.db', tipo: 'application/vnd.sqlite3' },
  planilha: { nome: 'Resumo financeiro.xlsx', tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
}
export type ConteudoDrive = keyof typeof ARQUIVOS

export interface ArquivoDrive {
  id: string
  modifiedTime: string
  size?: string
  md5Checksum: string
  headRevisionId: string
}

const md5 = (b: Buffer): string => createHash('md5').update(b).digest('hex')

async function erroDoDrive(r: Response): Promise<Error> {
  const corpo = (await r.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[]; message?: string } }
  const motivo = corpo.error?.errors?.[0]?.reason ?? ''
  console.error('Erro do Google Drive:', r.status, motivo, corpo.error?.message)
  if (r.status === 401) return new ErroSessao()
  if (motivo === 'storageQuotaExceeded') return new ErroNegocio('Seu Google Drive está sem espaço. Libere espaço e tente novamente.')
  if (motivo === 'insufficientPermissions') return new ErroSessao('O app não tem permissão para usar o Google Drive. Saia da conta e entre de novo, marcando essa permissão.')
  if (motivo === 'accessNotConfigured') return new ErroNegocio('A API do Google Drive não está ativada no projeto do aplicativo.')
  return new ErroNegocio('O Google Drive não respondeu como esperado. Tente novamente em alguns minutos.')
}

export function criarDrive({ auth, buscar }: { auth: Auth; buscar: Buscar }) {
  /** Requisição autenticada; se o token for recusado, renova e tenta mais uma vez. */
  const chamar = async (url: string, init: RequestInit = {}, limiteMs?: number): Promise<Response> => {
    const tentar = async (renovar: boolean): Promise<Response> =>
      requisitar(buscar, url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${await auth.tokenDeAcesso(renovar)}` } }, limiteMs)
    let r = await tentar(false)
    if (r.status === 401) r = await tentar(true)
    if (!r.ok) throw await erroDoDrive(r)
    return r
  }
  const json = async <T>(url: string, init?: RequestInit): Promise<T> => (await chamar(url, init)).json() as Promise<T>
  const procurar = async <T>(q: string, campos: string): Promise<T | null> => {
    const busca = new URLSearchParams({ q, fields: `files(${campos})`, orderBy: 'modifiedTime desc', pageSize: '1', spaces: 'drive' })
    return (await json<{ files: T[] }>(`${API}?${busca}`)).files[0] ?? null
  }

  const pasta = async (): Promise<string> => {
    const existente = await procurar<{ id: string }>(`name = '${PASTA_DRIVE}' and mimeType = '${TIPO_PASTA}' and trashed = false`, 'id')
    if (existente) return existente.id
    const nova = await json<{ id: string }>(`${API}?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: PASTA_DRIVE, mimeType: TIPO_PASTA })
    })
    return nova.id
  }

  return {
    /** O arquivo guardado no Drive, mesmo que a pessoa o tenha movido ou renomeado; null se não houver. */
    consultar: (qual: ConteudoDrive) => procurar<ArquivoDrive>(`appProperties has { key='conteudo' and value='${qual}' } and trashed = false`, CAMPOS),

    /** Envia o arquivo: substitui o conteúdo de `existente` ou cria o arquivo na pasta do app. */
    async enviar(qual: ConteudoDrive, conteudo: Buffer, existente: ArquivoDrive | null): Promise<ArquivoDrive> {
      const { nome, tipo } = ARQUIVOS[qual]
      const metadados = existente ? {} : { name: nome, parents: [await pasta()], appProperties: { conteudo: qual } }
      const inicio = await chamar(`${API_ENVIO}${existente ? `/${existente.id}` : ''}?uploadType=resumable&fields=${CAMPOS}`, {
        method: existente ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': tipo },
        body: JSON.stringify(metadados)
      })
      const destino = inicio.headers.get('location')
      if (!destino) throw new ErroNegocio('O Google Drive não aceitou o envio. Tente novamente.')
      const r = await chamar(destino, { method: 'PUT', headers: { 'Content-Type': tipo }, body: new Uint8Array(conteudo) }, LIMITE_TRANSFERENCIA_MS)
      const enviado = (await r.json()) as ArquivoDrive
      if (enviado.md5Checksum !== md5(conteudo)) throw new ErroNegocio('O arquivo chegou ao Google Drive com erro. Sincronize de novo.')
      return enviado
    },

    async baixar(arquivo: ArquivoDrive): Promise<Buffer> {
      const r = await chamar(`${API}/${arquivo.id}?alt=media`, {}, LIMITE_TRANSFERENCIA_MS)
      const conteudo = await r.arrayBuffer().then(Buffer.from, () => null)
      if (!conteudo || md5(conteudo) !== arquivo.md5Checksum) {
        throw new ErroNegocio('O download do Google Drive não foi concluído. Seus dados não foram alterados; tente novamente.')
      }
      return conteudo
    }
  }
}

export type Drive = ReturnType<typeof criarDrive>
