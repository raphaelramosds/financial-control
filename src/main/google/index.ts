import { join } from 'node:path'
import { app, net, safeStorage, shell } from 'electron'
import { criarAuth } from './auth'
import { criarDrive } from '../../core/google/drive'
import { criarEstado } from './estado'
import type { Buscar } from '../../core/google/http'
import type { Google } from './integracao'

/** Liga a integração ao Electron. Sem credenciais no build (.env), devolve null e o app funciona sem login. */
export function criarGoogle(): Google | null {
  const clientId = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_ID
  const clientSecret = import.meta.env.MAIN_VITE_GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) return null
  const buscar: Buscar = (url, init) => net.fetch(url, init) // usa o proxy do sistema
  const estado = criarEstado(join(app.getPath('userData'), 'google.json'), {
    cifrar: async (texto) => (await safeStorage.encryptStringAsync(texto)).toString('base64'),
    decifrar: async (cifrado) => (await safeStorage.decryptStringAsync(Buffer.from(cifrado, 'base64'))).result
  })
  const auth = criarAuth({ credenciais: { clientId, clientSecret }, estado, buscar, abrirNavegador: (url) => shell.openExternal(url) })
  return { estado, auth, drive: criarDrive({ auth, buscar }) }
}
