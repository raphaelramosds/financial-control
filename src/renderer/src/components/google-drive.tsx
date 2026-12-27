import { CloudDownload, CloudUpload, LogOut } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'
import type { DadosNoDrive, ResultadoSincronizacao, SessaoGoogle } from '@shared/types'
import { api, APARELHO, useAcao, web } from '@renderer/lib/api'
import { CONCLUA_LOGIN, dataHora, useEntrar, useSessaoGoogle } from '@renderer/lib/google'
import { useToast } from './toast'
import { Button, Card, CardHeader, Dialog } from './ui'

/** O "G" do Google, nas cores da marca. */
function IconeGoogle() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** Botão de login; enquanto o navegador não responde, vira "Cancelar". */
export function BotaoEntrar({ entrar, className, disabled, curto = false }: { entrar: ReturnType<typeof useEntrar>; className?: string; disabled?: boolean; curto?: boolean }) {
  return entrar.isPending ? (
    <Button variant="outline" className={className} onClick={() => void api.google.cancelarLogin()}>
      {curto ? 'Cancelar' : 'Cancelar login'}
    </Button>
  ) : (
    <Button variant="outline" className={className} onClick={() => entrar.mutate([])} disabled={disabled}>
      <IconeGoogle /> {curto ? 'Entrar' : 'Entrar com o Google'}
    </Button>
  )
}

type Conflito = Extract<ResultadoSincronizacao, { status: 'conflito' }>

/** Situação da sincronização, em uma linha. */
function Situacao({ sessao, className }: { sessao: SessaoGoogle; className?: string }) {
  if (sessao.alteracoesPendentes) return <p className={cn('text-xs font-medium text-amber-700', className)}>Alterações não sincronizadas</p>
  return <p className={cn('text-xs text-muted', className)}>{sessao.ultimaSincronizacao ? `Última: ${dataHora(sessao.ultimaSincronizacao)}` : 'Ainda não sincronizado'}</p>
}

/** Topo da tela no celular, onde não há barra lateral. */
function Topo({ situacao, children }: { situacao: ReactNode; children: ReactNode }) {
  return (
    <header className="no-print flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-1.5 desk:hidden">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight">Controle Financeiro</p>
        {situacao}
      </div>
      {children}
    </header>
  )
}

/** Convite para o visitante entrar, no lugar de "Sincronizar dados". */
function EntrarNaBarra({ noTopo }: { noTopo: boolean }) {
  const entrar = useEntrar()
  if (noTopo) {
    return (
      <Topo situacao={<p className="truncate text-xs text-muted">{entrar.isPending ? CONCLUA_LOGIN : 'Usando como visitante'}</p>}>
        <BotaoEntrar entrar={entrar} curto className="shrink-0 px-3" />
      </Topo>
    )
  }
  return (
    <div className="space-y-1.5 px-3 pb-3">
      <BotaoEntrar entrar={entrar} className="w-full" />
      <p className="text-center text-xs text-muted">{entrar.isPending ? CONCLUA_LOGIN : 'Usando como visitante'}</p>
    </div>
  )
}

/** Botão "Sincronizar dados" com a situação da sincronização: na barra lateral ou, no celular, no topo da tela. */
export function SincronizarDados({ noTopo = false }: { noTopo?: boolean }) {
  const { data: sessao } = useSessaoGoogle()
  const toast = useToast()
  const [conflito, setConflito] = useState<Conflito | null>(null)
  const sincronizar = useAcao(async (revisaoConfirmada?: string) => {
    const r = await api.google.sincronizar(revisaoConfirmada)
    setConflito(r.status === 'conflito' ? r : null)
    if (r.status !== 'ok') return
    if (r.erroPlanilha) toast.erro(`Os dados foram enviados, mas a planilha não: ${r.erroPlanilha}`)
    else toast.sucesso('Dados e planilha enviados para o seu Google Drive.')
  })
  if (sessao?.visitante) return <EntrarNaBarra noTopo={noTopo} />
  if (!sessao?.email) return null
  const botao = (
    <Button variant="outline" className={noTopo ? 'shrink-0 px-3' : 'w-full'} onClick={() => sincronizar.mutate([])} disabled={sincronizar.isPending}>
      <CloudUpload className="h-4 w-4" />
      {sincronizar.isPending ? 'Sincronizando…' : noTopo ? 'Sincronizar' : 'Sincronizar dados'}
    </Button>
  )
  return (
    <>
      {noTopo ? (
        <Topo situacao={<Situacao sessao={sessao} className="truncate" />}>{botao}</Topo>
      ) : (
        <div className="space-y-1.5 px-3 pb-3">
          {botao}
          <Situacao sessao={sessao} className="text-center" />
        </div>
      )}
      <Dialog
        open={conflito !== null}
        onOpenChange={(o) => !o && !sincronizar.isPending && setConflito(null)}
        title="Substituir os dados do Drive?"
        footer={
          <>
            <Button variant="outline" onClick={() => setConflito(null)} disabled={sincronizar.isPending}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => conflito && sincronizar.mutate([conflito.revisao])} disabled={sincronizar.isPending}>
              {sincronizar.isPending ? 'Sincronizando…' : 'Substituir'}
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
    </>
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
    else toast.erro('Ainda não há dados no seu Google Drive. Use "Sincronizar" para enviar os deste ' + APARELHO + '.')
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
            {entrar.isPending ? (web ? `${CONCLUA_LOGIN}.` : 'Conclua o login na aba que abrimos no seu navegador.') : 'Entre com a sua conta Google para sincronizar e recuperar os dados pelo seu Drive.'}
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
        description={`Conectado como ${sessao.email} · ${sessao.ultimaSincronizacao ? `última sincronização em ${dataHora(sessao.ultimaSincronizacao)}` : 'ainda não sincronizado'}`}
      />
      <div className="space-y-4 p-4 sm:p-5">
        {sessao.precisaEntrarDeNovo && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 rounded-md bg-red-50 px-3 py-2.5 text-sm text-red-900">
            <p>{entrar.isPending ? `${CONCLUA_LOGIN}.` : 'O acesso ao Google Drive foi perdido. Entre de novo para sincronizar e recuperar.'}</p>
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
