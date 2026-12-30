import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Api, RecursosWeb } from '@shared/types'
import { ErroNegocio } from '../src/core/repositories'
import { criarApiWeb } from '../src/web/api'
import { ErroOutraAba, type Armazenamento, type CopiaNova, type Gravacao } from '../src/web/armazenamento'
import type { Contas } from '../src/web/contas'
import { criarGoogleWeb, type PedirToken } from '../src/web/google'
import { GoogleFalso } from './google-falso'

/** Navegador de mentira: o que foi gravado sobrevive a "recarregar" (abrir de novo). */
class NavegadorFalso implements Armazenamento {
  bancos = new Map<string, Uint8Array>()
  guardadas: (CopiaNova & { id: number })[] = []
  falha: Error | null = null
  baixados: { nome: string; bytes: Uint8Array }[] = []
  escolhido: Uint8Array | null = null
  confirma = true
  perdeuAba = false
  sessoes: Contas | undefined
  /** null = build sem o ID do cliente do Google. */
  google: GoogleFalso | null = null
  janela: PedirToken = (email) => this.google!.janela(email)

  ler = async (b: string) => this.bancos.get(b)
  contas = async () => this.sessoes
  gravar = async (b: string, { bytes, copia, contas }: Gravacao) => {
    await Promise.resolve()
    if (this.falha) throw this.falha
    if (bytes) this.bancos.set(b, bytes)
    if (contas) this.sessoes = contas
    if (copia) this.guardadas.push({ ...copia, id: this.guardadas.length + 1 })
  }
  copias = async () => this.guardadas.map(({ id, nome }) => ({ id, nome, criadaEm: '' })).reverse()
  copia = async (id: number) => this.guardadas.find((c) => c.id === id)

  abrir = () =>
    criarApiWeb({
      armazenamento: this,
      criarGoogle: (contaAtiva) => this.google && criarGoogleWeb({ pedirToken: (email) => this.janela(email), buscar: this.google.buscar, contaAtiva }),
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

  it('a marca de conta paga fica gravada ao reabrir e some ao apagar tudo', async () => {
    const [categoria] = await api.categorias.list()
    const c = await api.contasFixas.create({ descricao: 'Internet', categoriaId: categoria.id, valor: 100, parcelas: 1, mesInicio: '2026-12' })
    await api.contasPagas.marcar({ contaId: c.id, mes: '2026-12', paga: true })
    ;({ api } = await nav.abrir())
    expect(await api.contasPagas.list()).toEqual([{ contaId: c.id, mes: '2026-12' }])
    await api.dados.apagarTudo('APAGAR')
    expect(await api.contasPagas.list()).toEqual([])
  })

  it('o extrato importado e a categoria escolhida ficam gravados ao reabrir', async () => {
    const [e] = await api.extratos.importar({ arquivo: 'Nubank_2026-11-06.csv', conteudo: 'date,title,amount\n2026-10-10,Fulano,"10,00"' })
    await api.extratos.categorizar({ lancamentoId: e.lancamentos[0].id, categoria: 'compras' })
    ;({ api } = await nav.abrir())
    expect((await api.extratos.list())[0]).toMatchObject({ tipo: 'cartao', mes: '2026-11', lancamentos: [{ valor: 1000, categoria: 'compras' }] })
  })

  it('exporta a planilha', async () => {
    expect(await api.relatorio.exportarXlsx({})).toMatch(/^controle-financeiro-.*\.xlsx$/)
    expect([...nav.baixados[0].bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 3, 4])
  })
})

describe('versão web: login e Google Drive', () => {
  let google: GoogleFalso
  /** Outro navegador, com o mesmo Google. */
  const aparelho = async () => {
    const n = new NavegadorFalso()
    n.google = google
    return { nav: n, ...(await n.abrir()) }
  }
  beforeEach(async () => {
    google = new GoogleFalso()
    nav.google = google
    ;({ api, web } = await nav.abrir())
  })

  it('sem o ID do cliente no build, funciona sem login', async () => {
    nav.google = null
    ;({ api } = await nav.abrir())
    expect((await api.google.sessao()).configurado).toBe(false)
    await expect(api.google.sincronizar()).rejects.toThrow('não está configurada')
  })

  it('os dados do visitante passam para a primeira conta, e cada conta tem o seu banco', async () => {
    expect(await api.google.sessao()).toMatchObject({ configurado: true, email: null, visitante: false })
    expect(await api.google.entrarComoVisitante()).toMatchObject({ visitante: true })
    await api.bancos.create(banco('Do visitante'))
    expect(await api.google.entrar()).toMatchObject({ email: 'ana@exemplo.com', visitante: false, alteracoesPendentes: true })
    expect(await nomes()).toEqual(['Do visitante'])

    await api.google.sair()
    expect((await api.google.sessao()).email).toBeNull()
    google.conta = { sub: '222', email: 'bia@exemplo.com' }
    expect(await api.google.entrar()).toMatchObject({ email: 'bia@exemplo.com', alteracoesPendentes: false })
    expect(await nomes()).toEqual([])
    await api.bancos.create(banco('Da Bia'))
    await api.google.sair()
    await api.google.entrarComoVisitante()
    expect(await nomes()).toEqual([])
    await api.bancos.create(banco('Outro visitante'))

    google.conta = { sub: '111', email: 'ana@exemplo.com' }
    await api.google.entrar()
    expect(await nomes()).toEqual(['Do visitante'])
    // ao recarregar, continua na conta, sem abrir a janela do Google
    const antes = google.pedidos.length
    const { api: depois } = await nav.abrir()
    expect(await depois.google.sessao()).toMatchObject({ email: 'ana@exemplo.com', precisaEntrarDeNovo: false })
    expect(await nomes(depois)).toEqual(['Do visitante'])
    expect(google.pedidos.length).toBe(antes)
  })

  it('nada do acesso ao Google é gravado no navegador', async () => {
    await api.google.entrar()
    await api.google.sincronizar()
    expect(JSON.stringify(nav.sessoes)).not.toContain('acesso-')
  })

  it('login recusado, sem permissão, cancelado ou não gravado não troca de sessão', async () => {
    nav.janela = async () => ({ error: 'access_denied' })
    await expect(api.google.entrar()).rejects.toThrow('não foi autorizado')
    nav.janela = (email) => google.janela(email)
    google.escopo = 'openid email'
    await expect(api.google.entrar()).rejects.toThrow('marque a permissão')
    google.escopo = new GoogleFalso().escopo
    nav.janela = () => new Promise(() => {})
    const login = api.google.entrar()
    setTimeout(() => void api.google.cancelarLogin(), 5)
    await expect(login).rejects.toThrow('cancelado')
    nav.janela = (email) => google.janela(email)
    nav.falha = new ErroNegocio('sem espaço')
    await expect(api.google.entrar()).rejects.toThrow('sem espaço')
    nav.falha = null
    expect((await api.google.sessao()).email).toBeNull()
  })

  it('envia, recupera em outro aparelho com cópia de segurança e avisa do conflito', async () => {
    await api.google.entrar()
    await api.bancos.create(banco('Nubank'))
    expect((await api.google.sessao()).alteracoesPendentes).toBe(true)
    expect(await api.google.sincronizar()).toEqual({ status: 'ok' })
    expect(await api.google.sessao()).toMatchObject({ alteracoesPendentes: false, ultimaSincronizacao: expect.any(String) })
    expect([...google.arquivos.values()].map((a) => a.qual)).toEqual(['banco', 'planilha'])

    const outro = await aparelho()
    await outro.api.google.entrar()
    await outro.api.bancos.create(banco('Só do outro'))
    expect(await outro.api.google.sincronizar()).toMatchObject({ status: 'conflito', revisao: 'r1' })
    const dados = (await outro.api.google.consultar())!
    await outro.api.google.recuperar(dados.revisao)
    expect(await nomes(outro.api)).toEqual(['Nubank'])
    expect(await nomes((await outro.nav.abrir()).api)).toEqual(['Nubank'])
    expect((await outro.api.google.sessao()).alteracoesPendentes).toBe(false)
    expect((await outro.web.copias.listar())[0].nome).toMatch(/^financeiro-antes-recuperacao-/)

    await outro.api.bancos.create(banco('Inter'))
    expect(await outro.api.google.sincronizar()).toEqual({ status: 'ok' }) // depois de recuperar não há conflito
    expect(await api.google.sincronizar()).toMatchObject({ status: 'conflito', revisao: 'r2' })
    expect(await api.google.sincronizar('r2')).toEqual({ status: 'ok' })
  })

  it('o que muda durante o envio continua pendente', async () => {
    await api.google.entrar()
    await api.bancos.create(banco('Nubank'))
    const buscar = google.buscar
    google.buscar = async (url, init) => {
      if (url.startsWith('https://envio.exemplo') && url.includes('qual=banco')) await api.bancos.create(banco('Durante o envio'))
      return buscar(url, init)
    }
    nav.google = google
    ;({ api } = await nav.abrir())
    expect(await api.google.sincronizar()).toEqual({ status: 'ok' })
    expect((await api.google.sessao()).alteracoesPendentes).toBe(true)
  })

  it('renova o acesso pedindo a mesma conta, e não aceita outra', async () => {
    await api.google.entrar()
    ;({ api } = await nav.abrir()) // recarregar perde o acesso, que só fica em memória
    google.conta = { sub: '222', email: 'bia@exemplo.com' }
    await expect(api.google.sincronizar()).rejects.toThrow('Você escolheu bia@exemplo.com')
    expect(google.arquivos.size).toBe(0)
    google.conta = { sub: '111', email: 'ana@exemplo.com' }
    expect(await api.google.sincronizar()).toEqual({ status: 'ok' })
    expect(google.pedidos).toEqual([undefined, 'ana@exemplo.com', 'ana@exemplo.com'])
    google.acessos.clear() // revogado
    await expect(api.google.sincronizar()).rejects.toThrow('Tente de novo para renová-lo')
    expect(await api.google.sincronizar()).toEqual({ status: 'ok' })
  })

  it('arquivo inválido, download incompleto ou falta de internet não mexem nos dados', async () => {
    await api.google.entrar()
    await api.bancos.create(banco('Nubank'))
    await api.google.sincronizar()
    google.cortarDownload = true
    await expect(api.google.recuperar('r1')).rejects.toThrow('não foi concluído')
    google.cortarDownload = false
    ;[...google.arquivos.values()][0].conteudo = Buffer.from('não é um banco')
    await expect(api.google.recuperar('r1')).rejects.toThrow('não é um backup válido')
    google.semInternet = true
    await expect(api.google.sincronizar()).rejects.toThrow('Verifique sua internet')
    expect(await nomes()).toEqual(['Nubank'])
    expect(await web.copias.listar()).toEqual([])
  })
})
