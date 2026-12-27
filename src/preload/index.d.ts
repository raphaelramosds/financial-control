import type { Api, RecursosWeb } from '@shared/types'

declare global {
  interface Window {
    api: Api
    /** Presente só na versão web. */
    web?: RecursosWeb
  }
}

export {}
