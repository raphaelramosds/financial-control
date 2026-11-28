import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MES_REGEX, mesAtual, mesLabel, proximoMes, type Mes } from '@shared/month'
import { useToast } from './toast'
import { Button, Input } from './ui'

/**
 * Seletor de mês para adicionar uma coluna/linha a uma grade mensal. Sugere o mês seguinte ao
 * último lançado (ou o mês atual), mas qualquer mês pode ser escolhido.
 */
export function AdicionarMes({ meses, onAdicionar, disabled }: { meses: Mes[]; onAdicionar: (mes: Mes) => void; disabled?: boolean }) {
  const toast = useToast()
  const sugestao = meses.length ? proximoMes(meses[meses.length - 1]) : mesAtual()
  const [mes, setMes] = useState<Mes>(sugestao)

  // atualiza a sugestão quando a lista de meses muda
  useEffect(() => setMes(sugestao), [sugestao])

  const adicionar = () => {
    if (!MES_REGEX.test(mes)) return toast.erro('Escolha um mês válido.')
    if (meses.includes(mes)) return toast.erro(`${mesLabel(mes)} já está na tabela.`)
    onAdicionar(mes)
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type="month"
        aria-label="Mês a adicionar"
        className="h-8 w-48"
        value={mes}
        disabled={disabled}
        onChange={(e) => setMes(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && adicionar()}
      />
      <Button size="sm" onClick={adicionar} disabled={disabled || !mes}>
        <Plus className="h-4 w-4" /> Adicionar mês
      </Button>
    </div>
  )
}
