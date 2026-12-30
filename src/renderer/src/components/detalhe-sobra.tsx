import { ArrowDownLeft, ArrowUpRight, PiggyBank, type LucideIcon } from 'lucide-react'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { andamentoParcelas, valorNoMes } from '@shared/parcelas'
import { useContasFixas, useReceitasFixas, useResumoOrcamento } from '@renderer/lib/api'
import { cobradaNoMes, porVencimento } from '@renderer/lib/contas'
import { cn } from '@renderer/lib/utils'
import { CORES, IconeCor, type Cor } from './indicadores'
import { Dialog } from './ui'

interface ItemSobra {
  id: number
  nome: string
  valor: Cents
  /** Andamento das parcelas (ex.: "3/12"). */
  nota?: string | null
  partes?: { descricao: string; valor: Cents }[]
}

/** Uma parcela da conta: o total, com o sinal, e os itens que o formam. */
function Secao({ titulo, icone, cor, total, desconta, itens, vazio }: { titulo: string; icone: LucideIcon; cor: Cor; total: Cents; desconta?: boolean; itens: ItemSobra[]; vazio: string }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3 border-b border-border py-2 text-base font-bold">
        <IconeCor icone={icone} className={CORES[cor].cheio} />
        <h3 className="min-w-0 flex-1 break-words">{titulo}</h3>
        <span className="shrink-0 tabular">
          {desconta && total > 0 && '− '}
          {formatBRL(total)}
        </span>
      </div>
      {itens.length === 0 && <p className="py-2 text-muted">{vazio}</p>}
      <ul className="divide-y divide-border">
        {itens.map((i) => (
          <li key={i.id} className="py-2">
            <p className="flex items-center justify-between gap-3">
              <span className="min-w-0 break-words">
                {i.nome}
                {i.nota && <span className="ml-2 text-xs text-muted">{i.nota}</span>}
              </span>
              <span className="shrink-0 tabular">{formatBRL(i.valor)}</span>
            </p>
            {i.partes && (
              <ul className="mt-1 space-y-0.5 pl-4 text-xs text-muted">
                {i.partes.map((p, n) => (
                  <li key={n} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 break-words">{p.descricao}</span>
                    <span className="shrink-0 tabular">{formatBRL(p.valor)}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Como se chega a "Quanto sobra?": as receitas, menos as economias e as contas que nenhuma economia paga. */
export function DetalheSobra({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { data: o } = useResumoOrcamento()
  const { data: contas } = useContasFixas()
  const { data: receitas } = useReceitasFixas()
  if (!o || !contas || !receitas) return null
  const avulsas = porVencimento(contas.filter((c) => c.economiaDestinoId === null && cobradaNoMes(c, o.mes)))
  const pagaContas = o.economias.some((e) => e.contaIds.length > 0)
  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && onFechar()} title={`Quanto sobra? · ${mesLabel(o.mes)}`}>
      <div className="space-y-5 text-sm">
        <Secao titulo="Receitas" icone={ArrowDownLeft} cor="verde" total={o.totalReceitasFixas} itens={receitas.map((r) => ({ id: r.id, nome: r.descricao, valor: r.valor }))} vazio="Nenhuma receita cadastrada." />
        <Secao
          titulo="Economias"
          icone={PiggyBank}
          cor="azul"
          total={o.totalAportes}
          desconta
          itens={o.economias
            .filter((e) => e.valor > 0)
            .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
            // só um valor fixo não tem o que detalhar
            .map((e) => ({ id: e.id, nome: e.nome, valor: e.valor, partes: e.calculada ? e.composicao : undefined }))}
          vazio="Nenhuma economia com valor a guardar."
        />
        <Secao
          titulo={pagaContas ? 'Contas sem economia' : 'Contas'}
          icone={ArrowUpRight}
          cor="amarelo"
          total={o.contasAvulsas}
          desconta
          itens={avulsas.map((c) => ({ id: c.id, nome: c.descricao, valor: valorNoMes(c, o.mes), nota: andamentoParcelas(c, o.mes, mesLabel) }))}
          vazio={pagaContas ? 'Todas as contas do mês são pagas pelas economias.' : 'Nenhuma conta neste mês.'}
        />
        <div className="border-t border-border pt-3">
          <p className="flex items-center justify-between gap-3 text-base font-bold">
            <span>Quanto sobra</span>
            <span className={cn('tabular', o.quantoSobra < 0 ? 'text-negative' : 'text-positive')}>{formatBRL(o.quantoSobra)}</span>
          </p>
          {pagaContas && <p className="mt-1 text-xs text-muted">As contas pagas por uma economia já estão no valor dela e não são descontadas de novo.</p>}
        </div>
      </div>
    </Dialog>
  )
}
