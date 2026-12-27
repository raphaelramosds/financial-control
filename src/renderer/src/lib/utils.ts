import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/** O ponteiro principal é o dedo (celular ou tablet). */
export const TOQUE = window.matchMedia('(pointer: coarse)').matches
/** Verbo para as instruções na tela. */
export const CLIQUE = TOQUE ? 'Toque' : 'Clique'
