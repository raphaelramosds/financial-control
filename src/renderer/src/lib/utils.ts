import { useSyncExternalStore } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/** O ponteiro principal é o dedo (celular ou tablet). */
export const TOQUE = window.matchMedia('(pointer: coarse)').matches
/** Verbo para as instruções na tela. */
export const CLIQUE = TOQUE ? 'Toque' : 'Clique'

const telaEstreita = window.matchMedia('(width < 40rem)')
/** Tela de celular em pé: para o que não dá para adaptar só com CSS, como os gráficos. */
export const useTelaEstreita = (): boolean =>
  useSyncExternalStore(
    (avisar) => {
      telaEstreita.addEventListener('change', avisar)
      return () => telaEstreita.removeEventListener('change', avisar)
    },
    () => telaEstreita.matches
  )
