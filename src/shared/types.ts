import type { Extrato } from './extratos'
import type { Cents } from './money'
import type { Mes } from './month'
import type { ParcelasDoMes } from './parcelas'
import type {
  BancoInput,
  EconomiaInput,
  CategoriaInput,
  CategorizarInput,
  ConfigInput,
  ContaFixaInput,
  ContaPagaInput,
  DestinoEconomia,
  ImportarExtratoInput,
  ReceitaFixaInput,
  SaldoInput,
  PeriodoInput,
  TipoCategoria,
  TransporteInput
} from './schemas'

export type Tema = 'escuro' | 'claro' | 'sistema'

export interface Banco {
  id: number
  nome: string
  ativo: boolean
  /** Cor escolhida pelo usuário ('#rrggbb'); null = automática. Use corDoBanco() para exibir. */
  cor: string | null
}

export interface Categoria {
  id: number
  nome: string
  tipo: TipoCategoria
}

export interface ContaFixa {
  id: number
  descricao: string
  categoriaId: number
  /** Valor mensal; nas contas a prazo, o valor total. Use valorNoMes() para o que pesa no mês. */
  valor: Cents
  economiaDestinoId: number | null
  /** A prazo: número de parcelas e mês da primeira. Pontual: só o mês em que é cobrada. Todo mês: null nos dois. */
  parcelas: number | null
  mesInicio: Mes | null
  /** Dia do vencimento (1 a 31); null = não informado. */
  diaVencimento: number | null
}

/** Uma conta marcada como paga num mês. */
export interface ContaPaga {
  contaId: number
  mes: Mes
}

export interface ReceitaFixa {
  id: number
  descricao: string
  valor: Cents
}

export interface TransporteMes {
  id: number
  mes: Mes
  app: string
  valor: Cents
}

export interface Economia {
  id: number
  bancoId: number
  destino: DestinoEconomia
  nome: string
  percentualCdi: number | null
  observacoes: string
  /** Soma o maior gasto mensal com transporte ao valor. */
  incluirTransporte: boolean
  /** Valor fixo somado às contas incluídas; null = 0. */
  valorFixo: Cents | null
}

export interface SaldoBancario {
  id: number
  bancoId: number
  mes: Mes
  saldo: Cents
}

export interface Config {
  multiplicadorReserva: number
}

/** Uma parcela do valor de uma economia (ex.: uma conta fixa, o maior mês de transporte ou o valor fixo). */
export interface ItemComposicao {
  descricao: string
  valor: Cents
  /** Mês de referência (ex.: o mês de maior gasto com transporte). */
  mes?: Mes
}

export interface EconomiaComValor extends Economia {
  valor: Cents
  bancoNome: string
  /** Cor do banco da economia (já resolvida: escolhida ou automática). */
  bancoCor: string
  /** Ids das contas fixas incluídas na economia. */
  contaIds: number[]
  /** O que compõe o valor, item a item (a soma é o valor). */
  composicao: ItemComposicao[]
  /** A economia inclui contas ou transporte (o valor não é só o valor fixo). */
  calculada: boolean
}

export interface ResumoOrcamento {
  /** Mês de referência: define quais parcelas das contas a prazo entram nos totais. */
  mes: Mes
  totalContasFixas: Cents
  totalReceitasFixas: Cents
  salarioLiquido: Cents
  metaReserva: Cents
  maiorGastoTransporte: Cents
  economias: EconomiaComValor[]
  totalAportes: Cents
  /** Contas do mês que nenhuma economia paga (descontadas à parte de "Quanto sobra?"). */
  contasAvulsas: Cents
  quantoSobra: Cents
}

export interface SaldoBancoAtual {
  bancoId: number
  bancoNome: string
  saldo: Cents
}

export interface ResumoSaldos {
  mesAtual: Mes | null
  mesAnterior: Mes | null
  porBanco: SaldoBancoAtual[]
  totalAtual: Cents
  totalAnterior: Cents | null
  evolucao: Cents | null
  /** Total por mês, em ordem cronológica. */
  historico: { mes: Mes; total: Cents }[]
}

export interface Dashboard {
  orcamento: ResumoOrcamento
  saldos: ResumoSaldos
  contasFixas: ContaFixa[]
  receitasFixas: ReceitaFixa[]
  transportePorMes: { mes: Mes; total: Cents; porApp: Record<string, Cents> }[]
  apps: string[]
  /** Parcelas das contas a prazo mês a mês, do mês atual em diante. */
  parcelasPorMes: ParcelasDoMes[]
  /** Meses com algum lançamento (transporte, saldo ou parcela), para o filtro de período. */
  mesesDisponiveis: Mes[]
  /** Período aplicado (normalizado: de <= ate). */
  periodo: { de: Mes | null; ate: Mes | null }
}

/** Tudo o que as telas leem do banco, com dados fictícios. Os nomes são os das chaves de query (lib/api.ts). */
export interface DadosDemo {
  bancos: Banco[]
  categorias: Categoria[]
  contasFixas: ContaFixa[]
  contasPagas: ContaPaga[]
  receitasFixas: ReceitaFixa[]
  extratos: Extrato[]
  saldos: SaldoBancario[]
  config: Config
  resumoOrcamento: ResumoOrcamento
  resumoSaldos: ResumoSaldos
  dashboard: Dashboard
}

export interface Crud<T, I> {
  list(): Promise<T[]>
  create(input: I): Promise<T>
  update(id: number, input: I): Promise<T>
  remove(id: number): Promise<void>
}

export interface SessaoGoogle {
  /** O build tem as credenciais do Google. Sem elas, o app funciona sem login. */
  configurado: boolean
  /** Conta conectada; null = ninguém entrou. */
  email: string | null
  /** A pessoa escolheu usar o app sem login. */
  visitante: boolean
  /** A conta continua usando o app, mas o acesso ao Drive foi perdido. */
  precisaEntrarDeNovo: boolean
  /** Último envio ou recuperação neste computador (ISO 8601). */
  ultimaSincronizacao: string | null
  /** Há alterações que ainda não foram para o Drive. Só a versão web informa. */
  alteracoesPendentes?: boolean
}

export type ResultadoSincronizacao =
  /** `erroPlanilha`: os dados foram enviados, mas a planilha de resumo não. */
  | { status: 'ok'; erroPlanilha?: string }
  /** O arquivo do Drive mudou por fora: só é substituído se `revisao` for confirmada. */
  | { status: 'conflito'; revisao: string; modificadoEm: string }

export interface DadosNoDrive {
  revisao: string
  modificadoEm: string
  /** Em bytes. */
  tamanho: number
}

/** Cópia feita automaticamente antes de restaurar ou apagar os dados. */
export interface CopiaSeguranca {
  id: number
  /** Nome do arquivo ao baixar. */
  nome: string
  /** ISO 8601. */
  criadaEm: string
}

/** O que só a versão web oferece (window.web). No desktop não existe. */
export interface RecursosWeb {
  copias: {
    /** Da mais recente para a mais antiga. */
    listar(): Promise<CopiaSeguranca[]>
    baixar(id: number): Promise<void>
  }
}

/** Resultado padronizado de uma chamada IPC. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

export interface Api {
  bancos: Crud<Banco, BancoInput>
  categorias: Crud<Categoria, CategoriaInput>
  contasFixas: Crud<ContaFixa, ContaFixaInput>
  contasPagas: {
    list(): Promise<ContaPaga[]>
    marcar(input: ContaPagaInput): Promise<void>
  }
  receitasFixas: Crud<ReceitaFixa, ReceitaFixaInput>
  economias: Crud<Economia, EconomiaInput>
  transporte: {
    list(): Promise<TransporteMes[]>
    upsert(input: TransporteInput): Promise<TransporteMes>
    removeMes(mes: Mes): Promise<void>
  }
  extratos: {
    /** Do mais antigo para o mais recente. */
    list(): Promise<Extrato[]>
    /**
     * Identifica se é fatura do cartão ou extrato da conta e grava. A fatura substitui a do mesmo mês; o extrato da
     * conta, só os lançamentos do período que ele cobre. Devolve um extrato por mês.
     */
    importar(input: ImportarExtratoInput): Promise<Extrato[]>
    /** Vale para todos os lançamentos do estabelecimento; nos Pix, só para o lançamento. */
    categorizar(input: CategorizarInput): Promise<void>
    remove(id: number): Promise<void>
  }
  saldos: {
    list(): Promise<SaldoBancario[]>
    upsert(input: SaldoInput): Promise<SaldoBancario>
    removeMes(mes: Mes): Promise<void>
  }
  config: {
    get(): Promise<Config>
    set(input: ConfigInput): Promise<Config>
  }
  resumo: {
    orcamento(): Promise<ResumoOrcamento>
    saldos(): Promise<ResumoSaldos>
    dashboard(periodo?: PeriodoInput): Promise<Dashboard>
  }
  demo: {
    /** Dados fictícios para o tour guiado; os da pessoa não são lidos nem alterados. */
    dados(): Promise<DadosDemo>
  }
  backup: {
    criar(): Promise<string | null>
    restaurar(): Promise<boolean>
  }
  google: {
    sessao(): Promise<SessaoGoogle>
    /** Abre o login no navegador e espera a conclusão. */
    entrar(): Promise<SessaoGoogle>
    /** Usa o app sem login, com um banco só deste computador. */
    entrarComoVisitante(): Promise<SessaoGoogle>
    cancelarLogin(): Promise<void>
    /** Sai da conta; os dados locais ficam. */
    sair(): Promise<void>
    sincronizar(revisaoConfirmada?: string): Promise<ResultadoSincronizacao>
    /** O que há no Drive para recuperar; null se nada foi enviado. */
    consultar(): Promise<DadosNoDrive | null>
    recuperar(revisao: string): Promise<void>
  }
  dados: {
    /** Apaga todos os dados (exige o texto "APAGAR"); retorna o caminho da cópia de segurança. */
    apagarTudo(confirmacao: string): Promise<string>
  }
  relatorio: {
    /** Planilha com as abas Dashboard, Orçamento e Contas bancárias (tabelas e gráficos). */
    exportarXlsx(periodo?: PeriodoInput): Promise<string | null>
  }
  app: {
    /** Fecha o aplicativo. */
    sair(): Promise<void>
    /** Ajusta a barra de título e os menus do sistema ao tema. */
    tema(tema: Tema): Promise<void>
  }
}
