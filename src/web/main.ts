import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url'
import '@renderer/styles.css'
import '@renderer/lib/tema'
import { mensagemDeErro } from '../core/api'
import { nomeBackup } from '../core/backup'
import { criarApiWeb } from './api'
import { prepararOffline } from './atualizacao'
import { abrirArmazenamento, type Armazenamento } from './armazenamento'
import { bancoEmUso, SEM_CONTAS } from './contas'
import { criarGoogleWeb, criarPedirToken } from './google'
import { acompanharTeclado, assumirAba, navegador, ocuparAba } from './navegador'
import { iniciarSqlite } from './sqlite'

/** Aviso que cobre o app inteiro, para quando ele não pode ser usado nesta aba. */
function telaDeAviso(titulo: string, texto: string, botao?: { rotulo: string; acao: () => void }): void {
  document.getElementById('aviso')?.remove()
  const tela = document.createElement('div')
  tela.id = 'aviso'
  tela.setAttribute('role', 'alertdialog')
  tela.setAttribute('aria-label', titulo)
  tela.className = 'fixed inset-0 z-[100] grid place-items-center bg-background p-6'
  const caixa = document.createElement('div')
  caixa.className = 'max-w-sm text-center'
  const h1 = document.createElement('h1')
  h1.className = 'text-xl font-semibold'
  h1.textContent = titulo
  const p = document.createElement('p')
  p.className = 'mt-2 text-sm text-muted'
  p.textContent = texto
  caixa.append(h1, p)
  if (botao) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'mt-5 min-h-11 cursor-pointer rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground'
    b.textContent = botao.rotulo
    b.addEventListener('click', botao.acao)
    caixa.append(b)
  }
  tela.append(caixa)
  document.body.append(tela)
}

const avisarOutraAba = (): void =>
  telaDeAviso('Aberto em outra aba', 'Para proteger seus dados, o Controle Financeiro funciona em uma aba por vez.', { rotulo: 'Usar nesta aba', acao: assumirAba })

const clientId = import.meta.env.WEB_GOOGLE_CLIENT_ID as string | undefined

// as telas ficam depois do "#": um endereço escrito sem ele, como /manual, abre a mesma tela
if (location.pathname !== '/' && !location.hash) history.replaceState(null, '', `/#${location.pathname}`)

async function iniciar(): Promise<void> {
  if (!(await ocuparAba(avisarOutraAba))) return avisarOutraAba()
  let armazenamento: Armazenamento | undefined
  try {
    ;[armazenamento] = await Promise.all([abrirArmazenamento(), iniciarSqlite(() => wasm)])
    const { api, web } = await criarApiWeb({
      armazenamento,
      navegador,
      criarGoogle: (contaAtiva) => (clientId ? criarGoogleWeb({ pedirToken: criarPedirToken(clientId), buscar: (url, init) => fetch(url, init), contaAtiva }) : null),
      aoPerderAba: avisarOutraAba
    })
    window.api = api
    window.web = web
  } catch (e) {
    const mensagem = mensagemDeErro(e)
    // se os dados existem mas não abrem, a pessoa ainda consegue levá-los embora
    const lerDados = async (a: Armazenamento): Promise<Uint8Array | undefined> => a.ler(bancoEmUso((await a.contas()) ?? SEM_CONTAS))
    const dados = armazenamento && (await lerDados(armazenamento).catch(() => undefined))
    return telaDeAviso(
      'Não foi possível abrir o app',
      dados ? `${mensagem} Seus dados continuam guardados neste navegador.` : 'Verifique se o navegador está atualizado e fora do modo de navegação privada, e recarregue a página.',
      dados && { rotulo: 'Baixar meus dados', acao: () => navegador.baixar(nomeBackup(), dados, 'application/vnd.sqlite3') }
    )
  }
  acompanharTeclado()
  // pede para o navegador não descartar os dados quando faltar espaço
  void navigator.storage?.persist?.().catch(() => false)
  await import('@renderer/main') // só agora: as telas leem window.api ao carregar
  if (import.meta.env.PROD) prepararOffline().catch((e) => console.error('O app não ficou disponível sem internet:', e))
}

void iniciar()
