import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel, type Mes } from '@shared/month'
import type { Banco, SaldoBancario, TransporteMes } from '@shared/types'
import { api, useAcao } from '@renderer/lib/api'
import { Button, Dialog, Input } from './ui'
import { MoneyInput } from './ui/money-input'

/** Apps que sempre aparecem no formulário de transporte. */
const APPS_PADRAO = ['Uber', '99']

type Valores = Record<string, Cents | null>

function Rodape({
  temLancamento,
  salvando,
  excluindo,
  onExcluir,
  onCancelar,
  onSalvar
}: {
  temLancamento: boolean
  salvando: boolean
  excluindo: boolean
  onExcluir: () => void
  onCancelar: () => void
  onSalvar: () => void
}) {
  return (
    <>
      {temLancamento && (
        <Button variant="outline" className="mr-auto text-negative hover:bg-red-50" onClick={onExcluir} disabled={salvando || excluindo}>
          <Trash2 className="h-4 w-4" />
          {excluindo ? 'Excluindo…' : 'Excluir mês'}
        </Button>
      )}
      <Button variant="outline" onClick={onCancelar}>
        Cancelar
      </Button>
      <Button onClick={onSalvar} disabled={salvando || excluindo}>
        {salvando ? 'Salvando…' : 'Salvar'}
      </Button>
    </>
  )
}

function LinhaValor({ rotulo, valor, onChange, allowNegative }: { rotulo: string; valor: Cents | null; onChange: (v: Cents | null) => void; allowNegative?: boolean }) {
  return (
    <label className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:grid-cols-[1fr_12rem] items-center gap-3 text-sm">
      <span className="font-medium">{rotulo}</span>
      <MoneyInput value={valor} onChange={onChange} allowNegative={allowNegative} aria-label={rotulo} />
    </label>
  )
}

/**
 * Valores a gravar: campos preenchidos são salvos; um campo esvaziado que já tinha
 * lançamento vira 0; campos vazios sem lançamento são ignorados.
 */
function aGravar(valores: Valores, existentes: Set<string>): [string, Cents][] {
  return Object.entries(valores).flatMap(([k, v]): [string, Cents][] => (v !== null ? [[k, v]] : existentes.has(k) ? [[k, 0]] : []))
}

// ---- Transporte ------------------------------------------------------------------
export function TransporteMesDialog({ mes, registros, onFechar }: { mes: Mes | null; registros: TransporteMes[]; onFechar: () => void }) {
  const doMes = registros.filter((r) => r.mes === mes)
  const [valores, setValores] = useState<Valores>({})
  const [novoApp, setNovoApp] = useState('')

  useEffect(() => {
    if (!mes) return
    const apps = [...new Set([...APPS_PADRAO, ...registros.map((r) => r.app)])]
    setValores(Object.fromEntries(apps.map((a) => [a, registros.find((r) => r.mes === mes && r.app === a)?.valor ?? null])))
    setNovoApp('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes])

  const salvar = useAcao(async () => {
    if (!mes) return
    for (const [app, valor] of aGravar(valores, new Set(doMes.map((r) => r.app)))) await api.transporte.upsert({ mes, app, valor })
    onFechar()
  }, 'Transporte salvo.')
  const excluir = useAcao(async () => {
    if (!mes || !window.confirm(`Excluir os lançamentos de transporte de ${mesLabel(mes)}?`)) return
    await api.transporte.removeMes(mes)
    onFechar()
  })

  const adicionarApp = () => {
    const nome = novoApp.trim()
    if (nome && !(nome in valores)) setValores((v) => ({ ...v, [nome]: null }))
    setNovoApp('')
  }
  const total = Object.values(valores).reduce<number>((s, v) => s + (v ?? 0), 0)

  return (
    <Dialog
      open={mes !== null}
      onOpenChange={(o) => !o && onFechar()}
      title={mes ? `Transporte · ${mesLabel(mes)}` : ''}
      footer={
        <Rodape
          temLancamento={doMes.length > 0}
          salvando={salvar.isPending}
          excluindo={excluir.isPending}
          onExcluir={() => excluir.mutate([])}
          onCancelar={onFechar}
          onSalvar={() => salvar.mutate([])}
        />
      }
    >
      <div className="space-y-3">
        {Object.entries(valores).map(([app, v]) => (
          <LinhaValor key={app} rotulo={app} valor={v} onChange={(nv) => setValores((x) => ({ ...x, [app]: nv }))} />
        ))}
        <div className="flex gap-2 pt-1">
          <Input
            className="h-8"
            placeholder="Novo aplicativo"
            value={novoApp}
            onChange={(e) => setNovoApp(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                adicionarApp()
              }
            }}
          />
          <Button size="sm" variant="outline" className="shrink-0 whitespace-nowrap" onClick={adicionarApp} disabled={!novoApp.trim()}>
            <Plus className="h-4 w-4" /> Adicionar app
          </Button>
        </div>
        <div className="flex justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Total do mês</span>
          <span className="tabular">{formatBRL(total)}</span>
        </div>
      </div>
    </Dialog>
  )
}

// ---- Saldos ------------------------------------------------------------------------
export function SaldoMesDialog({ mes, bancos, saldos, onFechar }: { mes: Mes | null; bancos: Banco[]; saldos: SaldoBancario[]; onFechar: () => void }) {
  const doMes = saldos.filter((s) => s.mes === mes)
  const linhas = bancos.filter((b) => b.ativo || doMes.some((s) => s.bancoId === b.id))
  const [valores, setValores] = useState<Valores>({})

  useEffect(() => {
    if (!mes) return
    setValores(Object.fromEntries(linhas.map((b) => [String(b.id), saldos.find((s) => s.mes === mes && s.bancoId === b.id)?.saldo ?? null])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes])

  const salvar = useAcao(async () => {
    if (!mes) return
    for (const [bancoId, saldo] of aGravar(valores, new Set(doMes.map((s) => String(s.bancoId))))) {
      await api.saldos.upsert({ bancoId: Number(bancoId), mes, saldo })
    }
    onFechar()
  }, 'Saldos salvos.')
  const excluir = useAcao(async () => {
    if (!mes || !window.confirm(`Excluir os saldos de ${mesLabel(mes)}?`)) return
    await api.saldos.removeMes(mes)
    onFechar()
  })

  const total = Object.values(valores).reduce<number>((s, v) => s + (v ?? 0), 0)

  return (
    <Dialog
      open={mes !== null}
      onOpenChange={(o) => !o && onFechar()}
      title={mes ? `Saldo de fechamento · ${mesLabel(mes)}` : ''}
      footer={
        <Rodape
          temLancamento={doMes.length > 0}
          salvando={salvar.isPending}
          excluindo={excluir.isPending}
          onExcluir={() => excluir.mutate([])}
          onCancelar={onFechar}
          onSalvar={() => salvar.mutate([])}
        />
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-muted">Saldo de cada banco no último dia do mês.</p>
        {linhas.map((b) => (
          <LinhaValor key={b.id} rotulo={b.nome} allowNegative valor={valores[String(b.id)] ?? null} onChange={(nv) => setValores((x) => ({ ...x, [String(b.id)]: nv }))} />
        ))}
        <div className="flex justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Total</span>
          <span className="tabular">{formatBRL(total)}</span>
        </div>
      </div>
    </Dialog>
  )
}
