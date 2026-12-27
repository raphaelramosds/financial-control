/**
 * Página descartável que responde às dúvidas do plano: o banco funciona e persiste no navegador? O
 * login e o envio ao Drive funcionam sem servidor? A web enxerga o arquivo enviado pelo desktop?
 */
import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url'
import { formatBRL } from '@shared/money'
import { criarContexto, type Contexto } from '../../core/contexto'
import type SqliteWeb from '../sqlite'
import { arquivos, iniciarSqlite } from '../sqlite'

const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'
const API = 'https://www.googleapis.com/drive/v3/files'
const API_ENVIO = 'https://www.googleapis.com/upload/drive/v3/files'
const CAMPOS = 'id,name,modifiedTime,size,sha256Checksum,headRevisionId'

interface Arquivo {
  id: string
  name: string
  modifiedTime: string
  size: string
  sha256Checksum: string
  headRevisionId: string
}
interface RespostaToken {
  access_token?: string
  expires_in?: number | string
  scope?: string
  error?: string
}
interface Gsi {
  accounts: {
    oauth2: {
      initTokenClient(c: {
        client_id: string
        scope: string
        callback: (r: RespostaToken) => void
        error_callback: (e: { type: string }) => void
      }): { requestAccessToken(o?: { prompt?: string }): void }
    }
  }
}

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
function anotar(lista: 'banco' | 'drive', tipo: 'ok' | 'erro' | 'info', texto: string): void {
  const li = document.createElement('li')
  li.className = tipo
  li.textContent = texto
  el(lista).append(li)
}
function exigir(condicao: unknown, mensagem: string): asserts condicao {
  if (!condicao) throw new Error(mensagem)
}

const bytesDe = (ctx: Contexto): Uint8Array => (ctx.conexao.sqlite as unknown as SqliteWeb).serialize()
const sha256 = async (b: Uint8Array): Promise<string> =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(b)))].map((x) => x.toString(16).padStart(2, '0')).join('')

// ---- 1. Banco ----------------------------------------------------------------
const promessa = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, falha) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => falha(r.error)
  })
async function abrirIdb(): Promise<IDBDatabase> {
  const r = indexedDB.open('prototipo-controle-financeiro', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('bancos')
  return promessa(r)
}
async function gravar(chave: string, bytes: Uint8Array): Promise<void> {
  const idb = await abrirIdb()
  await new Promise<void>((ok, falha) => {
    const tx = idb.transaction('bancos', 'readwrite', { durability: 'strict' })
    tx.objectStore('bancos').put(bytes, chave)
    tx.oncomplete = () => ok()
    tx.onerror = tx.onabort = () => falha(tx.error)
  })
  idb.close()
}
async function ler(chave: string): Promise<Uint8Array | undefined> {
  const idb = await abrirIdb()
  const r = await promessa<Uint8Array | undefined>(idb.transaction('bancos').objectStore('bancos').get(chave))
  idb.close()
  return r
}

async function testarBanco(): Promise<void> {
  await iniciarSqlite(() => wasm)
  const salvo = await ler('teste')
  if (salvo) arquivos.set('teste.db', salvo)
  const ctx = criarContexto('teste.db')
  anotar('banco', 'ok', 'SQLite em WebAssembly aberto, com as migrações do desktop.')
  const antes = ctx.repos.bancos.list().length
  anotar('banco', salvo ? 'ok' : 'info', salvo ? `Dados da visita anterior recuperados: ${antes} banco(s) de teste.` : 'Primeira visita: recarregue a página para confirmar que os dados ficam.')
  ctx.repos.bancos.create({ nome: `Banco de teste ${antes + 1}`, ativo: true, cor: null })
  const inicio = performance.now()
  const bytes = bytesDe(ctx)
  await gravar('teste', bytes)
  anotar('banco', 'ok', `Banco salvo no IndexedDB: ${Math.round(bytes.length / 1024)} KB em ${(performance.now() - inicio).toFixed(0)} ms.`)
  const relido = await ler('teste')
  exigir(relido && (await sha256(relido)) === (await sha256(bytes)), 'O banco relido do IndexedDB é diferente do gravado.')
  ctx.conexao.sqlite.close()
}

// ---- 2. Google Drive -----------------------------------------------------------
function carregarGsi(): Promise<Gsi> {
  return new Promise((ok, falha) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => ok((window as unknown as { google: Gsi }).google)
    s.onerror = () => falha(new Error('Não foi possível carregar o login do Google.'))
    document.head.append(s)
  })
}

async function testarDrive(token: string): Promise<void> {
  const chamar = async (etapa: string, url: string, init: RequestInit = {}): Promise<Response> => {
    const r = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } }).catch((e: unknown) => {
      throw new Error(`${etapa}: requisição bloqueada (rede, CORS ou CSP): ${String(e)}`)
    })
    if (!r.ok) throw new Error(`${etapa}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`)
    return r
  }
  const baixar = async (a: Arquivo): Promise<Uint8Array> => {
    const b = new Uint8Array(await (await chamar('Download', `${API}/${a.id}?alt=media`)).arrayBuffer())
    exigir((await sha256(b)) === a.sha256Checksum, 'O arquivo baixado não confere com o do Drive.')
    return b
  }

  const conta = (await (await chamar('Conta', 'https://www.googleapis.com/oauth2/v3/userinfo')).json()) as { sub?: string; email?: string }
  exigir(conta.sub && conta.email, 'O Google não informou a conta.')
  anotar('drive', 'ok', `Conta identificada: ${conta.email}`)

  // Só leitura: o arquivo que o desktop enviou
  const busca = new URLSearchParams({ q: "appProperties has { key='conteudo' and value='banco' } and trashed = false", fields: `files(${CAMPOS})`, orderBy: 'modifiedTime desc', pageSize: '1' })
  const { files } = (await (await chamar('Busca', `${API}?${busca}`)).json()) as { files: Arquivo[] }
  if (files[0]) {
    anotar('drive', 'ok', `A web enxerga o arquivo do desktop: ${files[0].name}, de ${new Date(files[0].modifiedTime).toLocaleString('pt-BR')}.`)
    arquivos.set('drive.db', await baixar(files[0]))
    const ctx = criarContexto('drive.db')
    const { orcamento } = ctx.resumo.dashboard()
    anotar('drive', 'ok', `Banco do desktop aberto: ${ctx.repos.bancos.list().length} banco(s), ${ctx.repos.contasFixas.list().length} conta(s) fixa(s), sobra de ${formatBRL(orcamento.quantoSobra)}. Compare com o desktop.`)
    ctx.conexao.sqlite.close()
  } else {
    anotar('drive', 'erro', 'Nenhum arquivo do desktop encontrado. Sincronize pelo desktop com esta mesma conta; se já sincronizou, a web não enxerga os arquivos dele.')
  }

  // Envio, com um arquivo só deste teste
  const ctx = criarContexto('envio.db')
  const enviar = async (id: string | null): Promise<Arquivo> => {
    const bytes = bytesDe(ctx)
    const inicio = await chamar('Início do envio', `${API_ENVIO}${id ? `/${id}` : ''}?uploadType=resumable&fields=${CAMPOS}`, {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/vnd.sqlite3' },
      body: JSON.stringify(id ? {} : { name: 'teste-prototipo-web.db', appProperties: { conteudo: 'teste-prototipo' } })
    })
    const destino = inicio.headers.get('location')
    exigir(destino, 'O navegador não consegue ler o endereço de envio (cabeçalho Location).')
    const r = (await (await chamar('Envio', destino, { method: 'PUT', headers: { 'Content-Type': 'application/vnd.sqlite3' }, body: new Uint8Array(bytes) })).json()) as Arquivo
    exigir(r.sha256Checksum === (await sha256(bytes)), 'O arquivo chegou ao Drive com erro.')
    return r
  }
  let id: string | null = null
  try {
    const criado = await enviar(null)
    id = criado.id
    anotar('drive', 'ok', 'Arquivo de teste criado no Drive e conferido.')
    ctx.repos.bancos.create({ nome: 'Alterado', ativo: true, cor: null })
    const alterado = await enviar(id)
    exigir(alterado.headRevisionId !== criado.headRevisionId, 'A revisão não mudou; o aviso de conflito não funcionaria.')
    await baixar(alterado)
    anotar('drive', 'ok', 'Arquivo de teste substituído, baixado e conferido; a revisão mudou.')
  } finally {
    ctx.conexao.sqlite.close()
    if (id) {
      await chamar('Limpeza', `${API}/${id}`, { method: 'DELETE' })
      anotar('drive', 'info', 'Arquivo de teste apagado do Drive.')
    }
  }
}

const mensagem = (e: unknown): string => (e instanceof Error ? e.message : String(e))

async function prepararDrive(): Promise<void> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId) return anotar('drive', 'info', 'Falta VITE_GOOGLE_CLIENT_ID no .env (cliente OAuth do tipo "Aplicativo da Web").')
  const botao = el<HTMLButtonElement>('testar')
  const gsi = await carregarGsi()
  const cliente = gsi.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: `openid email ${ESCOPO_DRIVE}`,
    error_callback: (e) => {
      anotar('drive', 'erro', `Login não concluído: ${e.type}`)
      botao.disabled = false
    },
    callback: async (r) => {
      try {
        exigir(r.access_token, `Login recusado: ${r.error}`)
        exigir(r.scope?.split(' ').includes(ESCOPO_DRIVE), 'A permissão do Google Drive não foi marcada.')
        anotar('drive', 'ok', `Login feito sem servidor; o acesso vale ${Math.round(Number(r.expires_in) / 60)} minutos.`)
        await testarDrive(r.access_token)
        anotar('drive', 'ok', 'Teste do Drive concluído.')
      } catch (e) {
        anotar('drive', 'erro', mensagem(e))
      } finally {
        botao.disabled = false
      }
    }
  })
  botao.disabled = false
  botao.addEventListener('click', () => {
    el('drive').replaceChildren()
    botao.disabled = true
    cliente.requestAccessToken()
  })
}

try {
  await testarBanco()
  await prepararDrive()
} catch (e) {
  anotar('banco', 'erro', mensagem(e))
}
