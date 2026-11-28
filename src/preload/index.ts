import { contextBridge, ipcRenderer } from 'electron'
import { CANAIS } from '@shared/canais'
import type { IpcResult } from '@shared/types'

// Monta window.api a partir da lista de canais. Erros chegam como { ok: false, error }
// e são relançados aqui como Error com a mensagem já pronta para o usuário.
const api: Record<string, Record<string, (...args: unknown[]) => Promise<unknown>>> = {}
for (const canal of CANAIS) {
  const [grupo, metodo] = canal.split('.')
  api[grupo] ??= {}
  api[grupo][metodo] = async (...args: unknown[]) => {
    const r = (await ipcRenderer.invoke(canal, ...args)) as IpcResult<unknown>
    if (!r.ok) throw new Error(r.error)
    return r.data
  }
}

contextBridge.exposeInMainWorld('api', api)
