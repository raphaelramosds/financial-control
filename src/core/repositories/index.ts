import { and, asc, between, desc, eq, inArray } from 'drizzle-orm'
import type { AnySQLiteColumn, AnySQLiteTable } from 'drizzle-orm/sqlite-core'
import type { z } from 'zod'
import type { Db } from '../db'
import * as t from '../db/schema'
import { ErroNegocio } from '../erro'
import { lerExtrato } from '../extratos'
import { categoriaAutomatica, chaveEstabelecimento, ehPix, type Extrato } from '@shared/extratos'
import {
  bancoInput,
  economiaInput,
  categoriaInput,
  categorizarInput,
  configInput,
  contaFixaInput,
  contaPagaInput,
  mesSchema,
  idSchema,
  importarExtratoInput,
  receitaFixaInput,
  saldoInput,
  transporteInput,
  type CategorizarInput,
  type ConfigInput,
  type ContaFixaInput,
  type ContaPagaInput,
  type EconomiaInput,
  type ImportarExtratoInput
} from '@shared/schemas'
import type { Banco, Economia, Categoria, Config, ContaFixa, ContaPaga, ReceitaFixa } from '@shared/types'

export { ErroNegocio }

function traduzirErro(e: unknown, emUso: string): never {
  const { code, message } = e as { code?: string; message?: string }
  // ON DELETE RESTRICT é reportado como SQLITE_CONSTRAINT_TRIGGER pelo SQLite
  if (code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || message?.includes('FOREIGN KEY constraint failed')) {
    throw new ErroNegocio(emUso)
  }
  if (code === 'SQLITE_CONSTRAINT_UNIQUE') throw new ErroNegocio('Já existe um registro com esses dados.')
  throw e
}

/** CRUD genérico para tabelas com coluna `id`, validando a entrada com Zod. */
function crud<Row, S extends z.ZodType>(
  db: Db,
  tabela: AnySQLiteTable,
  idCol: AnySQLiteColumn,
  schema: S,
  mensagemEmUso: string,
  ordem: AnySQLiteColumn = idCol
) {
  const buscar = (id: number): Row => {
    const row = db.select().from(tabela).where(eq(idCol, id)).get()
    if (!row) throw new ErroNegocio('Registro não encontrado.')
    return row as Row
  }
  return {
    list: (): Row[] => db.select().from(tabela).orderBy(asc(ordem)).all() as Row[],
    create: (input: z.input<S>): Row => {
      const data = schema.parse(input) as never
      try {
        return db.insert(tabela).values(data).returning().get() as Row
      } catch (e) {
        traduzirErro(e, mensagemEmUso)
      }
    },
    update: (id: number, input: z.input<S>): Row => {
      idSchema.parse(id)
      buscar(id)
      const data = schema.parse(input) as never
      try {
        return db.update(tabela).set(data).where(eq(idCol, id)).returning().get() as Row
      } catch (e) {
        traduzirErro(e, mensagemEmUso)
      }
    },
    remove: (id: number): void => {
      idSchema.parse(id)
      try {
        db.delete(tabela).where(eq(idCol, id)).run()
      } catch (e) {
        traduzirErro(e, mensagemEmUso)
      }
    }
  }
}

export const CONFIG_PADRAO: Config = {
  multiplicadorReserva: 6
}

export function criarRepositorios(db: Db) {
  const economiaSemContas = economiaInput.omit({ contaIds: true })
  const economias = crud<Economia, typeof economiaSemContas>(db, t.economia, t.economia.id, economiaSemContas, 'Não foi possível salvar: banco inválido.')
  /** Grava a economia e faz das contas escolhidas exatamente as contas vinculadas a ela. */
  const salvarEconomia = (salvar: (dados: Omit<EconomiaInput, 'contaIds'>) => Economia, input: EconomiaInput): Economia => {
    const { contaIds, ...dados } = economiaInput.parse(input)
    return db.transaction((tx) => {
      const economia = salvar(dados)
      tx.update(t.contaFixa).set({ economiaDestinoId: null }).where(eq(t.contaFixa.economiaDestinoId, economia.id)).run()
      if (contaIds.length > 0) {
        const r = tx.update(t.contaFixa).set({ economiaDestinoId: economia.id }).where(inArray(t.contaFixa.id, contaIds)).run()
        if (r.changes !== new Set(contaIds).size) throw new ErroNegocio('Uma das contas escolhidas não existe mais.')
      }
      return economia
    })
  }
  const contasFixas = crud<ContaFixa, typeof contaFixaInput>(db, t.contaFixa, t.contaFixa.id, contaFixaInput, 'Categoria ou economia inválida.')
  /** Parcelas existem só (e sempre) na categoria "A prazo". Nas outras, um mês sem parcelas é o da conta pontual. */
  const ajustarParcelas = (input: ContaFixaInput): ContaFixaInput => {
    const dados = contaFixaInput.parse(input)
    const categoria = db.select().from(t.categoria).where(eq(t.categoria.id, dados.categoriaId)).get()
    if (categoria?.tipo !== 'a_prazo') return { ...dados, parcelas: null, mesInicio: dados.parcelas === null ? dados.mesInicio : null }
    if (dados.parcelas === null) throw new ErroNegocio('Informe o número de parcelas e o mês em que a conta começou.')
    return dados
  }
  const listarExtratos = (): Extrato[] => {
    const escolhidas = new Map(db.select().from(t.categoriaEstabelecimento).all().map((r) => [r.estabelecimento, r.categoria]))
    const porExtrato = new Map<number, Extrato['lancamentos']>()
    for (const { extratoId, ...l } of db.select().from(t.lancamentoExtrato).orderBy(desc(t.lancamentoExtrato.data), asc(t.lancamentoExtrato.id)).all()) {
      const categoria = l.categoria ?? escolhidas.get(chaveEstabelecimento(l.descricao)) ?? categoriaAutomatica(l.descricao)
      const lista = porExtrato.get(extratoId) ?? []
      lista.push({ ...l, categoria })
      porExtrato.set(extratoId, lista)
    }
    return db
      .select()
      .from(t.extrato)
      .orderBy(asc(t.extrato.mes), asc(t.extrato.emissor))
      .all()
      .map((e) => ({ ...e, lancamentos: porExtrato.get(e.id) ?? [] }))
  }
  return {
    bancos: crud<Banco, typeof bancoInput>(
      db,
      t.banco,
      t.banco.id,
      bancoInput,
      'Este banco tem economias vinculadas. Remova-as ou marque o banco como inativo.',
      t.banco.nome
    ),
    categorias: crud<Categoria, typeof categoriaInput>(
      db,
      t.categoria,
      t.categoria.id,
      categoriaInput,
      'Esta categoria está sendo usada por contas fixas.',
      t.categoria.nome
    ),
    contasFixas: {
      ...contasFixas,
      create: (input: ContaFixaInput) => contasFixas.create(ajustarParcelas(input)),
      update: (id: number, input: ContaFixaInput) => contasFixas.update(id, ajustarParcelas(input))
    },
    contasPagas: {
      list: (): ContaPaga[] => db.select().from(t.contaPaga).orderBy(asc(t.contaPaga.mes), asc(t.contaPaga.contaId)).all(),
      marcar: (input: ContaPagaInput): void => {
        const { paga, ...chave } = contaPagaInput.parse(input)
        if (!paga) {
          db.delete(t.contaPaga)
            .where(and(eq(t.contaPaga.contaId, chave.contaId), eq(t.contaPaga.mes, chave.mes)))
            .run()
          return
        }
        try {
          db.insert(t.contaPaga).values(chave).onConflictDoNothing().run()
        } catch (e) {
          traduzirErro(e, 'Esta conta não existe mais.')
        }
      }
    },
    receitasFixas: crud<ReceitaFixa, typeof receitaFixaInput>(db, t.receitaFixa, t.receitaFixa.id, receitaFixaInput, ''),
    economias: {
      ...economias,
      create: (input: EconomiaInput) => salvarEconomia((dados) => economias.create(dados), input),
      update: (id: number, input: EconomiaInput) => salvarEconomia((dados) => economias.update(id, dados), input)
    },

    transporte: {
      list: () => db.select().from(t.transporteMes).orderBy(asc(t.transporteMes.mes), asc(t.transporteMes.app)).all(),
      upsert: (input: z.input<typeof transporteInput>) => {
        const data = transporteInput.parse(input)
        return db
          .insert(t.transporteMes)
          .values(data)
          .onConflictDoUpdate({ target: [t.transporteMes.mes, t.transporteMes.app], set: { valor: data.valor } })
          .returning()
          .get()
      },
      removeMes: (mes: string) => {
        db.delete(t.transporteMes).where(eq(t.transporteMes.mes, mesSchema.parse(mes))).run()
      }
    },

    extratos: {
      list: listarExtratos,
      importar: (input: ImportarExtratoInput): Extrato[] => {
        const { arquivo, conteudo } = importarExtratoInput.parse(input)
        const { tipo, emissor, meses } = lerExtrato(arquivo, conteudo)
        const datas = meses.flatMap((m) => m.linhas.map((l) => l.data)).sort()
        const ids = db.transaction((tx) =>
          meses.map(({ mes, vencimento, linhas }) => {
            const { id } = tx
              .insert(t.extrato)
              .values({ tipo, emissor, mes, vencimento })
              .onConflictDoUpdate({ target: [t.extrato.tipo, t.extrato.emissor, t.extrato.mes], set: { vencimento } })
              .returning()
              .get()
            // a fatura vem sempre inteira; o extrato da conta pode cobrir só alguns dias, e o resto do mês fica como está
            const doExtrato = eq(t.lancamentoExtrato.extratoId, id)
            const substituidos = tipo === 'cartao' ? doExtrato : and(doExtrato, between(t.lancamentoExtrato.data, datas[0], datas[datas.length - 1]))
            // as categorias escolhidas para um lançamento só continuam nele
            const chave = (l: { data: string; descricao: string; valor: number }) => JSON.stringify([l.data, l.descricao, l.valor])
            const escolhidas = new Map<string, (typeof t.lancamentoExtrato.$inferSelect)['categoria'][]>()
            for (const l of tx.select().from(t.lancamentoExtrato).where(substituidos).orderBy(asc(t.lancamentoExtrato.id)).all()) {
              escolhidas.set(chave(l), [...(escolhidas.get(chave(l)) ?? []), l.categoria])
            }
            tx.delete(t.lancamentoExtrato).where(substituidos).run()
            for (const l of linhas) tx.insert(t.lancamentoExtrato).values({ ...l, extratoId: id, categoria: escolhidas.get(chave(l))?.shift() ?? null }).run()
            return id
          })
        )
        return listarExtratos().filter((e) => ids.includes(e.id))
      },
      categorizar: (input: CategorizarInput): void => {
        const { lancamentoId, categoria } = categorizarInput.parse(input)
        const l = db.select().from(t.lancamentoExtrato).where(eq(t.lancamentoExtrato.id, lancamentoId)).get()
        if (!l) throw new ErroNegocio('Este lançamento não existe mais.')
        if (ehPix(l.descricao)) {
          db.update(t.lancamentoExtrato).set({ categoria }).where(eq(t.lancamentoExtrato.id, lancamentoId)).run()
          return
        }
        db.insert(t.categoriaEstabelecimento)
          .values({ estabelecimento: chaveEstabelecimento(l.descricao), categoria })
          .onConflictDoUpdate({ target: t.categoriaEstabelecimento.estabelecimento, set: { categoria } })
          .run()
      },
      remove: (id: number): void => {
        db.delete(t.extrato).where(eq(t.extrato.id, idSchema.parse(id))).run()
      }
    },

    saldos: {
      list: () => db.select().from(t.saldoBancario).orderBy(asc(t.saldoBancario.mes)).all(),
      upsert: (input: z.input<typeof saldoInput>) => {
        const data = saldoInput.parse(input)
        try {
          return db
            .insert(t.saldoBancario)
            .values(data)
            .onConflictDoUpdate({ target: [t.saldoBancario.bancoId, t.saldoBancario.mes], set: { saldo: data.saldo } })
            .returning()
            .get()
        } catch (e) {
          traduzirErro(e, 'Banco inválido.')
        }
      },
      removeMes: (mes: string) => {
        db.delete(t.saldoBancario).where(eq(t.saldoBancario.mes, mesSchema.parse(mes))).run()
      }
    },

    config: {
      get: (): Config => {
        const rows = db.select().from(t.config).all()
        const salvo = Object.fromEntries(rows.filter((r) => r.chave in CONFIG_PADRAO).map((r) => [r.chave, JSON.parse(r.valor)]))
        return { ...CONFIG_PADRAO, ...salvo }
      },
      set: (input: ConfigInput): Config => {
        const data = configInput.parse(input)
        db.transaction((tx) => {
          for (const [chave, valor] of Object.entries(data)) {
            const json = JSON.stringify(valor)
            tx.insert(t.config)
              .values({ chave, valor: json })
              .onConflictDoUpdate({ target: t.config.chave, set: { valor: json } })
              .run()
          }
        })
        return { ...CONFIG_PADRAO, ...data }
      }
    }
  }
}

export type Repositorios = ReturnType<typeof criarRepositorios>
