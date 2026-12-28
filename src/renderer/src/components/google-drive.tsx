import { CloudDownload, CloudUpload, LogOut } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@renderer/lib/utils'
import type { DadosNoDrive, ResultadoSincronizacao, SessaoGoogle } from '@shared/types'
import { api, APARELHO, useAcao, web } from '@renderer/lib/api'
import { CONCLUA_LOGIN, dataHora, useEntrar, useSessaoGoogle } from '@renderer/lib/google'
import { classeDock, classeIconeDock } from './dock'
import { useToast } from './toast'
import { Button, Card, CardHeader, Dialog } from './ui'

/** O "G" do Google, nas cores da marca. */
function IconeGoogle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('h-4 w-4 shrink-0', className)} aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** Botão de login; enquanto o navegador não responde, vira "Cancelar". */
export function BotaoEntrar({ entrar, className, disabled }: { entrar: Entrar; className?: string; disabled?: boolean }) {
  return entrar.isPending ? (
    <Button variant="outline" className={className} onClick={() => void api.google.cancelarLogin()}>
      Cancelar login
    </Button>
  ) : (
    <Button variant="outline" className={className} onClick={() => entrar.mutate([])} disabled={disabled}>
      <IconeGoogle /> Entrar com o Google
    </Button>
  )
}

type Conflito = Extract<ResultadoSincronizacao, { status: 'conflito' }>

/** Situação da cópia no Drive, em poucas palavras. */
function situacao(sessao: SessaoGoogle): string {
  if (sessao.alteracoesPendentes) return 'Falta salvar alterações'
  return sessao.ultimaSincronizacao ? `Salvo em ${dataHora(sessao.ultimaSincronizacao)}` : 'Nada salvo ainda'
}

type Entrar = ReturnType<typeof useEntrar>

/** Envio para o Drive, só depois de a pessoa confirmar. Quando os dados de lá mudaram por fora, guarda o conflito até a pessoa decidir. */
export function useSincronizar() {
  const toast = useToast()
  const [confirmando, setConfirmando] = useState(false)
  const [conflito, setConflito] = useState<Conflito | null>(null)
  const envio = useAcao(async (revisaoConfirmada?: string) => {
    const r = await api.google.sincronizar(revisaoConfirmada)
    setConflito(r.status === 'conflito' ? r : null)
    if (r.status !== 'ok') return
    if (r.erroPlanilha) toast.erro(`Os dados foram enviados, mas a planilha não: ${r.erroPlanilha}`)
    else toast.sucesso('Dados e planilha salvos no seu Google Drive.')
  })
  return {
    pedir: () => setConfirmando(true),
    confirmando,
    enviar: (revisao?: string) => {
      setConfirmando(false)
      envio.mutate([revisao])
    },
    enviando: envio.isPending,
    conflito,
    cancelar: () => {
      setConfirmando(false)
      setConflito(null)
    }
  }
}

type Sincronizar = ReturnType<typeof useSincronizar>

/** Texto dos itens do Drive, ao lado do ícone: curto no celular e, com espaço, inteiro e com a situação. */
function TextoDock({ curto, nome, detalhe, alerta }: { curto: string; nome: string; detalhe: string; alerta?: boolean }) {
  return (
    <>
      <span className="md:hidden">{curto}</span>
      <span className="hidden text-left md:block">
        <span className="block text-xs font-semibold">{nome}</span>
        <span className={cn('block text-[11px] font-normal leading-tight', alerta && 'font-medium text-menu-alerta')}>{detalhe}</span>
      </span>
    </>
  )
}

/** No dock: "Salvar no Google Drive" com a situação ou, para o visitante, o convite para entrar. */
export function SincronizarDados({ entrar, sincronizar }: { entrar: Entrar; sincronizar: Sincronizar }) {
  const { data: sessao } = useSessaoGoogle()
  if (sessao?.visitante) {
    const nome = entrar.isPending ? 'Cancelar login' : 'Entrar com o Google'
    return (
      <button type="button" className={classeDock} aria-label={nome} title={nome} onClick={() => (entrar.isPending ? void api.google.cancelarLogin() : entrar.mutate([]))}>
        <span className={cn(classeIconeDock, 'grid place-items-center rounded-full bg-white')}>
          <IconeGoogle className="h-3.5 w-3.5" />
        </span>
        <TextoDock curto={entrar.isPending ? 'Cancelar' : 'Entrar'} nome={nome} detalhe="Usando como visitante" />
      </button>
    )
  }
  if (!sessao?.email) return null
  const { enviando } = sincronizar
  const pendente = sessao.alteracoesPendentes && !enviando
  const rotulo = `Salvar no Google Drive. ${situacao(sessao)}`
  return (
    <button type="button" className={classeDock} aria-label={rotulo} title={rotulo} onClick={sincronizar.pedir} disabled={enviando}>
      <span className="relative">
        <CloudUpload className={classeIconeDock} aria-hidden />
        {pendente && <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-menu-alerta ring-2 ring-menu" aria-hidden />}
      </span>
      <TextoDock curto={enviando ? 'Salvando…' : 'Drive'} nome={enviando ? 'Salvando…' : 'Salvar no Google Drive'} detalhe={situacao(sessao)} alerta={pendente} />
    </button>
  )
}

/** Confirmação de todo envio, com o que muda no Drive e o que não muda no aparelho. */
export function EnvioDialog({ sincronizar: { confirmando, enviar, cancelar } }: { sincronizar: Sincronizar }) {
  const { data: sessao } = useSessaoGoogle()
  const ultima = sessao?.ultimaSincronizacao
  return (
    <Dialog
      open={confirmando}
      onOpenChange={(o) => !o && cancelar()}
      title="Salvar no Google Drive?"
      footer={
        <>
          <Button variant="outline" onClick={cancelar}>
            Cancelar
          </Button>
          <Button onClick={() => enviar()}>Salvar no Drive</Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p>
          Uma cópia de todos os dados deste {APARELHO} e uma planilha de resumo serão enviadas ao Google Drive de <strong className="break-words">{sessao?.email}</strong>.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          {ultima ? (
            <li>
              A cópia salva em <strong>{dataHora(ultima)}</strong> e a planilha anterior serão <strong>substituídas</strong>. O que você alterou ou excluiu aqui também muda lá.
            </li>
          ) : (
            <li>Se o Drive já tiver dados enviados por outro aparelho, você será avisado antes de substituí-los.</li>
          )}
          <li>Mudanças feitas direto na planilha do Drive serão perdidas.</li>
          <li>Os dados deste {APARELHO} não mudam.</li>
        </ul>
      </div>
    </Dialog>
  )
}

/** Confirmação para substituir dados do Drive que este aparelho não conhece. */
export function ConflitoDialog({ sincronizar: { conflito, enviando, enviar, cancelar } }: { sincronizar: Sincronizar }) {
  return (
    <Dialog
      open={conflito !== null}
      onOpenChange={(o) => !o && !enviando && cancelar()}
      title="Substituir os dados do Drive?"
      footer={
        <>
          <Button variant="outline" onClick={cancelar} disabled={enviando}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={() => conflito && enviar(conflito.revisao)} disabled={enviando}>
            {enviando ? 'Salvando…' : 'Substituir'}
          </Button>
        </>
      }
    >
      {conflito && (
        <div className="space-y-3 text-sm">
          <p>
            O Google Drive tem dados de <strong>{dataHora(conflito.modificadoEm)}</strong> que não foram enviados nem recuperados por este {APARELHO}.
          </p>
          <p className="text-muted">
            Se continuar, eles serão substituídos pelos dados deste {APARELHO}. Para usar os do Drive, cancele e vá em Configurações → Recuperar dados (Google Drive).
          </p>
        </div>
      )}
    </Dialog>
  )
}

const tamanho = (bytes: number): string => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('pt-BR')} KB`

/** Cartão de Configurações: conta conectada, recuperação dos dados e saída. */
export function GoogleDriveCard() {
  const { data: sessao } = useSessaoGoogle()
  const toast = useToast()
  const [dados, setDados] = useState<DadosNoDrive | null>(null)
  const entrar = useEntrar()
  const consultar = useAcao(async () => {
    const r = await api.google.consultar()
    if (r) setDados(r)
    else toast.erro('Ainda não há dados no seu Google Drive. Use "Salvar no Google Drive", no menu, para enviar os deste ' + APARELHO + '.')
  })
  const recuperar = useAcao(async (revisao: string) => {
    await api.google.recuperar(revisao)
    setDados(null)
  }, 'Dados recuperados do Google Drive.')
  const sair = useAcao(async () => {
    const pendentes = sessao?.alteracoesPendentes ? 'Há alterações que ainda não foram para o Google Drive. ' : ''
    if (!window.confirm(`Sair da conta Google? ${pendentes}Os dados continuam neste ${APARELHO}, mas só aparecem quando você entrar de novo com esta conta.`)) return
    await api.google.sair()
  })
  if (sessao?.visitante) {
    return (
      <Card>
        <CardHeader title="Google Drive" description="Você está usando o app como visitante" />
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-sm text-muted">
            {entrar.isPending ? (web ? `${CONCLUA_LOGIN}.` : 'Conclua o login na aba que abrimos no seu navegador.') : 'Entre com a sua conta Google para guardar uma cópia dos seus dados no Drive e poder recuperá-los depois.'}
          </p>
          <BotaoEntrar entrar={entrar} className="shrink-0" />
        </div>
      </Card>
    )
  }
  if (!sessao?.email) return null
  const ocupado = consultar.isPending || recuperar.isPending || sair.isPending || entrar.isPending

  return (
    <Card>
      <CardHeader
        title="Google Drive"
        description={`Conectado como ${sessao.email} · ${sessao.ultimaSincronizacao ? `dados salvos no Drive em ${dataHora(sessao.ultimaSincronizacao)}` : 'nada salvo no Drive ainda'}`}
      />
      <div className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-muted">
          O que você cadastra fica salvo neste {APARELHO}. O botão &quot;Salvar no Google Drive&quot;, no menu, guarda uma cópia na sua conta, para recuperar se trocar de aparelho ou perder os dados.
        </p>
        {sessao.precisaEntrarDeNovo && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 rounded-md bg-negative/15 px-3 py-2.5 text-sm text-foreground">
            <p>{entrar.isPending ? `${CONCLUA_LOGIN}.` : 'O acesso ao Google Drive foi perdido. Entre de novo para salvar e recuperar os dados.'}</p>
            <BotaoEntrar entrar={entrar} className="shrink-0" disabled={ocupado} />
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => consultar.mutate([])} disabled={ocupado}>
            <CloudDownload className="h-4 w-4" /> {consultar.isPending ? 'Consultando…' : 'Recuperar dados (Google Drive)'}
          </Button>
          <Button variant="ghost" onClick={() => sair.mutate([])} disabled={ocupado}>
            <LogOut className="h-4 w-4" /> Sair da conta
          </Button>
        </div>
      </div>
      <Dialog
        open={dados !== null}
        onOpenChange={(o) => !o && !recuperar.isPending && setDados(null)}
        title="Recuperar dados do Google Drive?"
        footer={
          <>
            <Button variant="outline" onClick={() => setDados(null)} disabled={recuperar.isPending}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => dados && recuperar.mutate([dados.revisao])} disabled={recuperar.isPending}>
              {recuperar.isPending ? 'Recuperando…' : 'Recuperar'}
            </Button>
          </>
        }
      >
        {dados && (
          <div className="space-y-3 text-sm">
            <p>
              Os dados deste {APARELHO} serão substituídos pelos enviados ao Drive em <strong>{dataHora(dados.modificadoEm)}</strong> ({tamanho(dados.tamanho)}).
            </p>
            <p className="text-muted">Antes, uma cópia dos dados atuais é salva {web ? 'neste navegador' : 'na pasta de dados do app'}; ela pode ser {web && 'baixada no cartão "Backup" e '}usada em "Restaurar backup…".</p>
          </div>
        )}
      </Dialog>
    </Card>
  )
}
