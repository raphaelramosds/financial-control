import { DatabaseBackup, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ConfigInput } from '@shared/schemas'
import { Carregando, Page } from '@renderer/components/page'
import { useToast } from '@renderer/components/toast'
import { Button, Card, CardHeader, Field, Input, Textarea } from '@renderer/components/ui'
import { api, useAcao, useConfig } from '@renderer/lib/api'

export function ConfiguracoesPage() {
  const { data: config } = useConfig()
  const toast = useToast()
  const [form, setForm] = useState<ConfigInput | null>(null)
  useEffect(() => {
    if (config) setForm(config)
  }, [config])

  const salvar = useAcao(async (v: ConfigInput) => api.config.set(v), 'Configurações salvas.')
  const backup = useAcao(async () => {
    const caminho = await api.backup.criar()
    if (caminho) toast.sucesso(`Backup salvo em ${caminho}`)
  })
  const restaurar = useAcao(async () => {
    if (!window.confirm('Restaurar um backup substitui todos os dados atuais (uma cópia de segurança dos dados atuais será criada antes). Continuar?')) return
    if (await api.backup.restaurar()) toast.sucesso('Backup restaurado.')
  })

  if (!form) return <Carregando />
  const set = <K extends keyof ConfigInput>(k: K, v: ConfigInput[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  return (
    <Page title="Configurações">
      <div className="grid max-w-3xl gap-5">
        <Card>
          <CardHeader title="Cálculos" />
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault()
              salvar.mutate([form])
            }}
          >
            <Field label="Multiplicador da reserva de emergência">
              <Input
                type="number"
                min={1}
                max={60}
                className="w-32"
                value={form.multiplicadorReserva}
                onChange={(e) => set('multiplicadorReserva', Number(e.target.value))}
              />
              <span className="text-xs text-muted">Meta da reserva = multiplicador × total das contas fixas (meses de custo fixo).</span>
            </Field>
            <Field label="Observação exibida no dashboard">
              <Textarea rows={3} value={form.observacaoDashboard} onChange={(e) => set('observacaoDashboard', e.target.value)} />
            </Field>
            <Field label="Pasta de backup automático">
              <Input value={form.pastaBackup} placeholder="Padrão: pasta de dados do aplicativo" onChange={(e) => set('pastaBackup', e.target.value)} />
              <span className="text-xs text-muted">Um backup por dia ao abrir o app; os 10 mais recentes são mantidos.</span>
            </Field>
            <div className="flex justify-end">
              <Button type="submit" disabled={salvar.isPending}>
                Salvar
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Backup" description="Os dados ficam num arquivo SQLite local" />
          <div className="flex gap-3 p-5">
            <Button variant="outline" onClick={() => backup.mutate([])} disabled={backup.isPending}>
              <DatabaseBackup className="h-4 w-4" /> Fazer backup agora
            </Button>
            <Button variant="outline" onClick={() => restaurar.mutate([])} disabled={restaurar.isPending}>
              <RotateCcw className="h-4 w-4" /> Restaurar backup…
            </Button>
          </div>
        </Card>
      </div>
    </Page>
  )
}
