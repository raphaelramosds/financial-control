import { useQuery } from '@tanstack/react-query'
import { DatabaseBackup, Download, RotateCcw, ShieldCheck, SunMoon, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ConfigInput } from '@shared/schemas'
import type { RecursosWeb } from '@shared/types'
import { GoogleDriveCard } from '@renderer/components/google-drive'
import { Carregando, Page } from '@renderer/components/page'
import { useToast } from '@renderer/components/toast'
import { Button, Campos, Card, CardHeader, Dialog, Field, Input, Segmentado } from '@renderer/components/ui'
import { api, useAcao, useConfig, web } from '@renderer/lib/api'
import { dataHora } from '@renderer/lib/google'
import { useTema } from '@renderer/lib/tema'

export function ConfiguracoesPage() {
  const { data: config } = useConfig()
  const [tema, setTema] = useTema()
  const toast = useToast()
  const [form, setForm] = useState<ConfigInput | null>(null)
  useEffect(() => {
    if (config) setForm(config)
  }, [config])

  const salvar = useAcao(async (v: ConfigInput) => api.config.set(v), 'Configurações salvas.')
  const backup = useAcao(async () => {
    const caminho = await api.backup.criar()
    if (caminho) toast.sucesso(web ? `Backup baixado: ${caminho}` : `Backup salvo em ${caminho}`)
  })
  const restaurar = useAcao(async () => {
    // na web, a confirmação vem depois da escolha do arquivo (o navegador só abre a escolha logo após o clique)
    if (!web && !window.confirm('Restaurar um backup substitui todos os dados atuais (uma cópia de segurança dos dados atuais será criada antes). Continuar?')) return
    if (await api.backup.restaurar()) toast.sucesso('Backup restaurado.')
  })

  if (!form) return <Carregando />
  const set = <K extends keyof ConfigInput>(k: K, v: ConfigInput[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  return (
    <Page title="Configurações">
      <div className="grid gap-5">
        <Campos titulo="Aparência">
          <Segmentado
            rotulo="Tema"
            icone={SunMoon}
            dica={tema === 'sistema' ? 'Acompanha o tema do seu aparelho.' : undefined}
            valor={tema}
            opcoes={[
              { valor: 'escuro', rotulo: 'Escuro' },
              { valor: 'claro', rotulo: 'Claro' },
              { valor: 'sistema', rotulo: 'Sistema' }
            ]}
            onChange={setTema}
          />
        </Campos>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            salvar.mutate([form])
          }}
        >
          <Campos titulo="Cálculos">
            <Field
              label="Multiplicador da reserva de emergência"
              icone={ShieldCheck}
              obrigatorio
              dica="Meta da reserva = multiplicador × total das contas fixas, sem as contas a prazo e pontuais (meses de custo fixo)."
            >
              <Input type="number" min={1} max={60} value={form.multiplicadorReserva} onChange={(e) => set('multiplicadorReserva', Number(e.target.value))} />
            </Field>
            <div className="flex justify-end px-4 py-3 sm:px-5">
              <Button type="submit" disabled={salvar.isPending}>
                Salvar
              </Button>
            </div>
          </Campos>
        </form>

        <Card data-tour="backup">
          <CardHeader title="Backup" description={web ? 'Cópias dos dados num arquivo' : 'Cópias dos dados num arquivo deste computador'} />
          {web && (
            <p className="px-4 pt-4 text-sm text-muted sm:px-5 sm:pt-5">
              Os dados ficam só neste navegador, e limpar os dados do site apaga tudo. Faça um backup de vez em quando.
            </p>
          )}
          <div className="flex flex-wrap gap-3 p-4 sm:p-5">
            <Button variant="outline" onClick={() => backup.mutate([])} disabled={backup.isPending}>
              <DatabaseBackup className="h-4 w-4" /> Fazer backup agora
            </Button>
            <Button variant="outline" onClick={() => restaurar.mutate([])} disabled={restaurar.isPending}>
              <RotateCcw className="h-4 w-4" /> Restaurar backup…
            </Button>
          </div>
          {web && <CopiasSeguranca copias={web.copias} />}
        </Card>

        <GoogleDriveCard />

        <ApagarDadosCard />
      </div>
    </Page>
  )
}

/** Cópias automáticas da versão web, que no desktop ficam numa pasta. */
function CopiasSeguranca({ copias }: { copias: RecursosWeb['copias'] }) {
  const { data: lista = [] } = useQuery({ queryKey: ['copias'], queryFn: () => copias.listar() })
  const baixar = useAcao((id: number) => copias.baixar(id))
  if (lista.length === 0) return null
  return (
    <div className="border-t border-border px-4 py-4 text-sm sm:px-5">
      <p className="font-medium">Cópias de segurança automáticas</p>
      <p className="text-xs text-muted">Feitas antes de restaurar ou apagar os dados. Para usar uma, baixe-a e escolha "Restaurar backup…".</p>
      <ul className="mt-2 divide-y divide-border">
        {lista.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-1.5">
            <span className="tabular">{dataHora(c.criadaEm)}</span>
            <Button variant="ghost" size="sm" onClick={() => baixar.mutate([c.id])} disabled={baixar.isPending}>
              <Download className="h-4 w-4" /> Baixar
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

const CONFIRMACAO = 'APAGAR'

/** Operação destrutiva: apaga todos os dados (com cópia de segurança automática antes). */
function ApagarDadosCard() {
  const toast = useToast()
  const navegar = useNavigate()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const apagar = useAcao(async () => {
    const copia = await api.dados.apagarTudo(texto.trim())
    setAberto(false)
    toast.sucesso(`Todos os dados foram apagados. ${web ? 'Há uma cópia de segurança em Configurações → Backup.' : `Cópia de segurança salva em ${copia}`}`)
    navegar('/inicio')
  })
  const confirmado = texto.trim() === CONFIRMACAO

  return (
    <Card className="border-negative/40">
      <CardHeader title="Apagar dados" description="Remove todos os dados do aplicativo" />
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <p className="text-sm text-muted">Apaga bancos, saldos, contas, receitas, economias, extratos e configurações, deixando o app como recém-instalado.</p>
        <Button
          variant="danger"
          className="shrink-0"
          onClick={() => {
            setTexto('')
            setAberto(true)
          }}
        >
          <Trash2 className="h-4 w-4" /> Apagar dados…
        </Button>
      </div>
      <Dialog
        open={aberto}
        onOpenChange={(o) => !apagar.isPending && setAberto(o)}
        title="Apagar todos os dados?"
        footer={
          <>
            <Button variant="outline" onClick={() => setAberto(false)} disabled={apagar.isPending}>
              Cancelar
            </Button>
            <Button variant="danger" disabled={!confirmado || apagar.isPending} onClick={() => apagar.mutate([])}>
              <Trash2 className="h-4 w-4" />
              {apagar.isPending ? 'Apagando…' : 'Apagar tudo'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="flex gap-3 rounded-campo bg-negative/15 px-3 py-2.5 text-foreground">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Esta operação remove permanentemente todos os dados do aplicativo:</p>
          </div>
          <ul className="list-disc space-y-0.5 pl-5 text-muted">
            <li>bancos e saldos de fechamento</li>
            <li>contas fixas, receitas fixas e economias</li>
            <li>extratos importados e gastos com transporte</li>
            <li>configurações</li>
          </ul>
          <p className="text-muted">
            Antes de apagar, uma cópia de segurança dos dados atuais é salva automaticamente {web ? 'neste navegador' : 'na pasta de dados do app'};
            ela pode ser {web ? 'baixada no cartão "Backup" e ' : ''}recuperada em "Restaurar backup…".
          </p>
          <Field label={`Digite ${CONFIRMACAO} para confirmar`}>
            <Input
              autoFocus
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmado && apagar.mutate([])}
              aria-label="Confirmação"
            />
          </Field>
        </div>
      </Dialog>
    </Card>
  )
}
