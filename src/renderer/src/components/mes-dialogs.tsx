import { Landmark } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel, type Mes } from '@shared/month'
import type { Banco, SaldoBancario } from '@shared/types'
import { api, useAcao } from '@renderer/lib/api'
import { AcoesFormulario } from './page'
import { Campos, Dialog, Field } from './ui'
import { MoneyInput } from './ui/money-input'

type Valores = Record<string, Cents | null>

/**
 * Valores a gravar: campos preenchidos são salvos; um campo esvaziado que já tinha
 * lançamento vira 0; campos vazios sem lançamento são ignorados.
 */
function aGravar(valores: Valores, existentes: Set<string>): [string, Cents][] {
  return Object.entries(valores).flatMap(([k, v]): [string, Cents][] => (v !== null ? [[k, v]] : existentes.has(k) ? [[k, 0]] : []))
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
      title={mes ? `Saldos · ${mesLabel(mes)}` : ''}
      acoes={
        <AcoesFormulario
          onSalvar={() => salvar.mutate([])}
          salvando={salvar.isPending}
          excluir={doMes.length > 0 ? { rotulo: 'Excluir mês', excluindo: excluir.isPending, onClick: () => excluir.mutate([]) } : undefined}
        />
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-muted">Saldo de cada banco no último dia do mês.</p>
        <Campos>
          {linhas.map((b) => (
            <Field key={b.id} label={b.nome} icone={Landmark}>
              <MoneyInput allowNegative value={valores[String(b.id)] ?? null} onChange={(nv) => setValores((x) => ({ ...x, [String(b.id)]: nv }))} />
            </Field>
          ))}
        </Campos>
        <div className="flex justify-between border-t border-border pt-3 text-sm font-semibold">
          <span>Total</span>
          <span className="tabular">{formatBRL(total)}</span>
        </div>
      </div>
    </Dialog>
  )
}
