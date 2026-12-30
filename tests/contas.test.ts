import { describe, expect, it } from 'vitest'
import type { ContaFixa } from '@shared/types'
import { vencimentoLabel } from '../src/renderer/src/lib/contas'

const conta = (c: Partial<ContaFixa>): ContaFixa => ({ id: 1, descricao: 'Conta', categoriaId: 1, valor: 1000, economiaDestinoId: null, parcelas: null, mesInicio: null, diaVencimento: 5, ...c })

describe('data do vencimento nas listas', () => {
  it('usa o mês mostrado e o último dia dos meses curtos', () => {
    expect(vencimentoLabel(conta({}), '2027-01')).toBe('05/01/2027')
    expect(vencimentoLabel(conta({ diaVencimento: 31 }), '2027-02')).toBe('28/02/2027')
    expect(vencimentoLabel(conta({ diaVencimento: null }), '2027-01')).toBeNull()
  })

  it('parceladas: a primeira data antes de começar e nenhuma depois de quitada', () => {
    const c = conta({ parcelas: 3, mesInicio: '2026-11' })
    expect(['2026-10', '2026-11', '2027-01', '2027-02'].map((m) => vencimentoLabel(c, m))).toEqual(['05/11/2026', '05/11/2026', '05/01/2027', null])
  })

  it('pontual: sempre a data dela', () => {
    const c = conta({ mesInicio: '2027-03' })
    expect(['2027-01', '2027-03', '2027-04'].map((m) => vencimentoLabel(c, m))).toEqual(['05/03/2027', '05/03/2027', '05/03/2027'])
  })
})
