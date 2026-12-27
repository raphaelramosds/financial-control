import type { CopiaSeguranca } from '@shared/types'
import { ErroNegocio } from '../core/repositories'
import type { Contas } from './contas'

const LIMITE_COPIAS = 5

/** Outra aba assumiu o app: esta não pode mais gravar, ou apagaria o que a outra salvou. */
export class ErroOutraAba extends ErroNegocio {
  constructor() {
    super('O Controle Financeiro foi aberto em outra aba. Esta aba não salva mais alterações.')
  }
}

export interface CopiaNova {
  nome: string
  bytes: Uint8Array
}

export interface Gravacao {
  bytes?: Uint8Array
  copia?: CopiaNova
  contas?: Contas
}

/** Onde a versão web guarda os bancos (arquivos .db inteiros) e as cópias de segurança. */
export interface Armazenamento {
  ler(banco: string): Promise<Uint8Array | undefined>
  contas(): Promise<Contas | undefined>
  /** Grava o que mudou (o banco, a cópia de segurança dele, as contas): ou tudo fica salvo, ou nada. */
  gravar(banco: string, novo: Gravacao): Promise<void>
  copias(banco: string): Promise<CopiaSeguranca[]>
  copia(id: number): Promise<CopiaNova | undefined>
}

type Registro = Omit<CopiaSeguranca, 'id'> & { id?: number; banco: string; bytes: Uint8Array }

const resultado = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, falha) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => falha(r.error)
  })

/** Abre o IndexedDB e torna esta aba a dona dos dados. */
export async function abrirArmazenamento(): Promise<Armazenamento> {
  const pedido = indexedDB.open('controle-financeiro', 1)
  pedido.onupgradeneeded = () => {
    const db = pedido.result
    db.createObjectStore('bancos')
    db.createObjectStore('copias', { keyPath: 'id', autoIncrement: true }).createIndex('banco', 'banco')
    db.createObjectStore('meta')
  }
  const idb = await resultado(pedido)
  const estaAba = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')

  /** Transação de escrita. `durability: strict` só conclui depois de os dados chegarem ao disco. */
  const escrever = (fn: (tx: IDBTransaction) => void): Promise<void> =>
    new Promise((ok, falha) => {
      const tx = idb.transaction(['bancos', 'copias', 'meta'], 'readwrite', { durability: 'strict' })
      tx.oncomplete = () => ok()
      tx.onabort = () => falha(tx.error ?? new Error('Gravação interrompida.'))
      fn(tx)
    })
  await escrever((tx) => tx.objectStore('meta').put(estaAba, 'dona'))

  return {
    ler: (banco) => resultado<Uint8Array | undefined>(idb.transaction('bancos').objectStore('bancos').get(banco)),
    contas: () => resultado<Contas | undefined>(idb.transaction('meta').objectStore('meta').get('contas')),
    async gravar(banco, { bytes, copia, contas }) {
      let outraAba = false
      try {
        await escrever((tx) => {
          // conferido dentro da transação: nem uma aba que ficou congelada consegue sobrescrever a atual
          const dona = tx.objectStore('meta').get('dona')
          dona.onsuccess = () => {
            if (dona.result !== estaAba) {
              outraAba = true
              return tx.abort()
            }
            if (bytes) tx.objectStore('bancos').put(bytes, banco)
            if (contas) tx.objectStore('meta').put(contas, 'contas')
            if (!copia) return
            const copias = tx.objectStore('copias')
            copias.add({ ...copia, banco, criadaEm: new Date().toISOString() } satisfies Registro)
            const ids = copias.index('banco').getAllKeys(banco)
            ids.onsuccess = () => {
              for (const id of ids.result.slice(0, -LIMITE_COPIAS)) copias.delete(id)
            }
          }
        })
      } catch (e) {
        if (outraAba) throw new ErroOutraAba()
        console.error('Falha ao gravar no navegador:', e)
        throw new ErroNegocio(
          e instanceof DOMException && e.name === 'QuotaExceededError'
            ? 'O navegador está sem espaço para salvar. A alteração não foi feita; libere espaço e tente novamente.'
            : 'O navegador não conseguiu salvar. A alteração não foi feita; tente novamente.'
        )
      }
    },
    async copias(banco) {
      const lista = await resultado<Required<Registro>[]>(idb.transaction('copias').objectStore('copias').index('banco').getAll(banco))
      return lista.map(({ id, nome, criadaEm }) => ({ id, nome, criadaEm })).reverse()
    },
    copia: (id) => resultado<CopiaNova | undefined>(idb.transaction('copias').objectStore('copias').get(id))
  }
}
