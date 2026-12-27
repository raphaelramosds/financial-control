import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Api, RecursosWeb } from '@shared/types'
import { ErroNegocio } from '../src/core/repositories'
import { criarApiWeb } from '../src/web/api'
import { ErroOutraAba, type Armazenamento, type CopiaNova } from '../src/web/armazenamento'

/** Navegador de mentira: o que foi gravado sobrevive a "recarregar" (abrir de novo). */
class NavegadorFalso implements Armazenamento {
  bancos = new Map<string, Uint8Array>()
  guardadas: (CopiaNova & { id: number })[] = []
  falha: Error | null = null
  baixados: { nome: string; bytes: Uint8Array }[] = []
  escolhido: Uint8Array | null = null
  confirma = true
  perdeuAba = false

  ler = async (b: string) => this.bancos.get(b)
  gravar = async (b: string, bytes: Uint8Array, copia?: CopiaNova) => {
    await Promise.resolve()
    if (this.falha) throw this.falha
    this.bancos.set(b, bytes)
    if (copia) this.guardadas.push({ ...copia, id: this.guardadas.length + 1 })
  }
  copias = async () => this.guardadas.map(({ id, nome }) => ({ id, nome, criadaEm: '' })).reverse()
  copia = async (id: number) => this.guardadas.find((c) => c.id === id)

  abrir = () =>
    criarApiWeb({
      armazenamento: this,
      banco: 'visitante',
      aoPerderAba: () => (this.perdeuAba = true),
      navegador: {
        baixar: (nome, bytes) => this.baixados.push({ nome, bytes }),
        escolherArquivo: async () => this.escolhido,
        confirmar: () => this.confirma
      }
    })
}

let nav: NavegadorFalso
let api: Api
let web: RecursosWeb
const nomes = async (a = api) => (await a.bancos.list()).map((b) => b.nome)
const banco = (nome: string) => ({ nome, ativo: true, cor: null })

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  nav = new NavegadorFalso()
  ;({ api, web } = await nav.abrir())
})

describe('versão web: dados', () => {
  it('cada alteração já está gravada quando a chamada termina', async () => {
    await api.bancos.create(banco('Nubank'))
    expect(await nomes((await nav.abrir()).api)).toEqual(['Nubank'])
    const [b] = await api.bancos.list()
    await api.saldos.upsert({ bancoId: b.id, mes: '2026-12', saldo: -500 })
    await api.config.set({ multiplicadorReserva: 9 })
    const depois = (await nav.abrir()).api
    expect((await depois.resumo.saldos()).totalAtual).toBe(-500)
    expect(await depois.config.get()).toEqual({ multiplicadorReserva: 9 })
  })

  it('alterações pedidas ao mesmo tempo não se perdem', async () => {
    await Promise.all(['A', 'B', 'C', 'D'].map((n) => api.bancos.create(banco(n))))
    expect(await nomes((await nav.abrir()).api)).toEqual(['A', 'B', 'C', 'D'])
  })

  it('se o navegador não conseguir gravar, avisa e desfaz a alteração; depois continua funcionando', async () => {
    await api.bancos.create(banco('Nubank'))
    nav.falha = new ErroNegocio('sem espaço')
    await expect(api.bancos.create(banco('Inter'))).rejects.toThrow('sem espaço')
    expect(await nomes()).toEqual(['Nubank'])
    nav.falha = null
    await api.bancos.create(banco('Itaú'))
    expect(await nomes((await nav.abrir()).api)).toEqual(['Itaú', 'Nubank'])
  })

  it('avisa quando outra aba assumiu o app', async () => {
    nav.falha = new ErroOutraAba()
    await expect(api.bancos.create(banco('Inter'))).rejects.toThrow('outra aba')
    expect(nav.perdeuAba).toBe(true)
  })

  it('erros de validação chegam com a mensagem para o usuário', async () => {
    await expect(api.bancos.create(banco(''))).rejects.toThrow(/\S/)
    const b = await api.bancos.create(banco('Nubank'))
    await api.economias.create({ bancoId: b.id, nome: 'Reserva' })
    await expect(api.bancos.remove(b.id)).rejects.toThrow('economias vinculadas')
  })
})

describe('versão web: backup, restauração e planilha', () => {
  it('baixa um backup e o restaura, guardando antes uma cópia dos dados atuais', async () => {
    await api.bancos.create(banco('Antigo'))
    expect(await api.backup.criar()).toMatch(/^financeiro-\d{4}-\d\d-\d\d\.db$/)
    nav.escolhido = nav.baixados[0].bytes
    await api.bancos.create(banco('Novo'))
    expect(await api.backup.restaurar()).toBe(true)
    expect(await nomes()).toEqual(['Antigo'])
    expect(await nomes((await nav.abrir()).api)).toEqual(['Antigo'])

    // a cópia automática traz os dados de antes
    const [copia] = await web.copias.listar()
    expect(copia.nome).toMatch(/^financeiro-antes-restauracao-/)
    await web.copias.baixar(copia.id)
    nav.escolhido = nav.baixados.at(-1)!.bytes
    await api.backup.restaurar()
    expect(await nomes()).toEqual(['Antigo', 'Novo'])
  })

  it('não muda nada se a pessoa desistir ou escolher um arquivo inválido', async () => {
    await api.bancos.create(banco('Nubank'))
    expect(await api.backup.restaurar()).toBe(false)
    nav.escolhido = new TextEncoder().encode('não é um banco')
    await expect(api.backup.restaurar()).rejects.toThrow('não é um backup válido')
    nav.escolhido = new Uint8Array()
    await expect(api.backup.restaurar()).rejects.toThrow('não é um backup válido')
    await api.backup.criar()
    nav.escolhido = nav.baixados[0].bytes
    nav.confirma = false
    expect(await api.backup.restaurar()).toBe(false)
    expect(await nomes()).toEqual(['Nubank'])
    expect(nav.guardadas).toEqual([])
  })

  it('se a gravação falhar durante a restauração, os dados atuais ficam', async () => {
    await api.backup.criar()
    nav.escolhido = nav.baixados[0].bytes
    await api.bancos.create(banco('Nubank'))
    nav.falha = new ErroNegocio('sem espaço')
    await expect(api.backup.restaurar()).rejects.toThrow('sem espaço')
    expect(await nomes()).toEqual(['Nubank'])
  })

  it('apaga tudo só com a confirmação, guardando uma cópia', async () => {
    await api.bancos.create(banco('Nubank'))
    await expect(api.dados.apagarTudo('apagar')).rejects.toThrow('APAGAR')
    expect(await api.dados.apagarTudo('APAGAR')).toMatch(/^financeiro-antes-de-apagar-/)
    expect(await nomes((await nav.abrir()).api)).toEqual([])
    expect(await api.categorias.list()).toHaveLength(3)
    expect(nav.guardadas).toHaveLength(1)
  })

  it('exporta a planilha', async () => {
    expect(await api.relatorio.exportarXlsx({})).toMatch(/^controle-financeiro-.*\.xlsx$/)
    expect([...nav.baixados[0].bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4])
  })
})
