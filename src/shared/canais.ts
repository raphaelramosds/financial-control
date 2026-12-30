/**
 * Lista dos métodos expostos pela API (window.api). Cada item 'grupo.metodo' vira um canal IPC
 * com o mesmo nome; o preload monta window.api a partir desta lista e o main registra um handler
 * para cada um.
 */
export const CANAIS = [
  ...(['bancos', 'categorias', 'contasFixas', 'receitasFixas', 'economias'] as const).flatMap(
    (g) => [`${g}.list`, `${g}.create`, `${g}.update`, `${g}.remove`] as const
  ),
  'contasPagas.list',
  'contasPagas.marcar',
  'transporte.list',
  'transporte.upsert',
  'transporte.removeMes',
  'extratos.list',
  'extratos.importar',
  'extratos.categorizar',
  'extratos.remove',
  'saldos.list',
  'saldos.upsert',
  'saldos.removeMes',
  'config.get',
  'config.set',
  'resumo.orcamento',
  'resumo.saldos',
  'resumo.dashboard',
  'demo.dados',
  'backup.criar',
  'backup.restaurar',
  'google.sessao',
  'google.entrar',
  'google.entrarComoVisitante',
  'google.cancelarLogin',
  'google.sair',
  'google.sincronizar',
  'google.consultar',
  'google.recuperar',
  'dados.apagarTudo',
  'relatorio.exportarXlsx',
  'app.sair',
  'app.tema'
] as const

export type Canal = (typeof CANAIS)[number]
