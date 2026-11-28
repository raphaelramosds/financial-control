import type { Api } from '@shared/types'

declare global {
  interface Window {
    api: Api
    __relatorioPronto?: boolean
  }
}

export {}
