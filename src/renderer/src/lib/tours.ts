import { web } from './api'
import { CLIQUE } from './utils'

export interface PassoTour {
  /** Tela em que o passo acontece. */
  tela: string
  /** Seletor do que fica em destaque. */
  alvo: string
  titulo: string
  texto: string
  /** O que dizer quando o destaque ainda não existe, por falta de cadastros. */
  vazio?: string
}

const tour = (nome: string): string => `[data-tour="${nome}"]`
const campo = (rotulo: string): string => tour(`campo:${rotulo}`)
const clique = CLIQUE.toLowerCase()

const SEM_CONTA = 'Aparece quando houver uma conta no mês.'
const SEM_FATURA = 'Aparece depois de importar uma fatura.'

/** Tours do manual. Só mostram: nada é cadastrado nem alterado. */
export const TOURS: Record<string, PassoTour[]> = {
  comecar: [
    { tela: '/receitas', alvo: tour('novo'), titulo: '1. O que entra', texto: `Comece pelas receitas: ${clique} aqui para cadastrar o salário e o que mais entra todo mês.` },
    { tela: '/contas', alvo: tour('novo'), titulo: '2. O que você paga', texto: 'Depois, cadastre as contas: aluguel, internet, compras parceladas.' },
    { tela: '/economias', alvo: tour('novo'), titulo: '3. O que você guarda', texto: 'Crie economias para separar o dinheiro das contas e dos seus objetivos.' },
    { tela: '/fatura', alvo: tour('importar'), titulo: '4. O cartão', texto: 'Importe a fatura do Nubank ou do Banco do Brasil para ver para onde foi o dinheiro.' },
    { tela: '/inicio', alvo: tour('sobra'), titulo: 'Pronto!', texto: 'O Início mostra quanto sobra no mês, já descontando tudo o que você cadastrou.' }
  ],
  inicio: [
    { tela: '/inicio', alvo: tour('sobra'), titulo: 'Quanto sobra?', texto: `Suas receitas, menos as economias e as contas que nenhuma delas paga. ${CLIQUE} no cartão para ver o cálculo.` },
    { tela: '/inicio', alvo: tour('saldo'), titulo: 'Evolução do saldo bancário', texto: 'Compara os dois últimos meses lançados. É por aqui que você lança o saldo de cada banco no fim do mês.' },
    { tela: '/inicio', alvo: tour('guardar'), titulo: 'Quanto guardar por mês?', texto: 'A soma das suas economias. Abre a lista delas.' },
    { tela: '/inicio', alvo: tour('fatura'), titulo: 'Fatura do cartão', texto: 'O total da fatura mais recente de cada banco. Abre os detalhes ou a importação.' },
    { tela: '/inicio', alvo: tour('reserva'), titulo: 'Reserva de emergência', texto: 'Quanto você precisaria ter para pagar suas contas por alguns meses. O número de meses se muda em Configurações.' },
    { tela: '/inicio', alvo: tour('categorias'), titulo: 'Gastos por categoria', texto: 'As contas do mês, separadas por tipo.' },
    { tela: '/inicio', alvo: tour('menu'), titulo: 'Menu', texto: 'Início, Contas, Receitas e, nos três pontos, o Google Drive, as Configurações e esta Ajuda.' }
  ],
  contas: [
    { tela: '/contas', alvo: tour('mes'), titulo: 'Escolha o mês', texto: 'As setas mostram o que há para pagar em cada mês.' },
    { tela: '/contas', alvo: `${tour('contas')} li label`, titulo: 'Marque como paga', texto: `${CLIQUE} no círculo. A cor dele avisa: verde é paga, amarelo vence em até dois dias e vermelho já venceu.`, vazio: SEM_CONTA },
    { tela: '/contas', alvo: `${tour('contas')} li`, titulo: 'Edite ou exclua', texto: `${CLIQUE} na conta para mudar os dados dela ou excluir.`, vazio: SEM_CONTA },
    { tela: '/contas', alvo: tour('novo'), titulo: 'Cadastre uma conta', texto: 'Este botão abre o formulário. Vamos dar uma olhada nele.' },
    { tela: '/contas/nova', alvo: campo('Repetição'), titulo: 'Como ela se repete', texto: 'Todo mês, em parcelas ou uma vez só. Os campos abaixo mudam conforme a escolha.' },
    { tela: '/contas/nova', alvo: tour('salvar'), titulo: 'Salve', texto: 'Preencha os campos com asterisco e salve. A conta aparece nos meses em que for cobrada.' }
  ],
  receitas: [
    { tela: '/receitas', alvo: tour('novo'), titulo: 'Cadastre uma receita', texto: 'Salário, renda extra, vale: tudo o que entra todo mês.' },
    { tela: '/receitas', alvo: `${tour('receitas')} li`, titulo: 'Edite ou exclua', texto: `${CLIQUE} na receita para mudar o valor ou excluir.`, vazio: 'Aparece quando houver uma receita.' },
    { tela: '/receitas', alvo: tour('total-receitas'), titulo: 'Total por mês', texto: 'É deste valor que o app parte para calcular quanto sobra.' }
  ],
  economias: [
    { tela: '/economias', alvo: tour('total-economias'), titulo: 'Quanto guardar', texto: 'A soma do que você separa por mês e, logo abaixo, quanto ainda sobra para guardar.' },
    { tela: '/economias', alvo: tour('novo'), titulo: 'Cadastre uma economia', texto: 'Uma para cada objetivo ou para o dinheiro das contas. Vamos ver o formulário.' },
    { tela: '/economias/nova', alvo: campo('Valor para guardar por mês'), titulo: 'Valor para guardar', texto: 'O que você quer separar além das contas que ela paga. Se ela só paga contas, deixe em branco.' },
    { tela: '/economias/nova', alvo: campo('Banco'), titulo: 'Banco', texto: 'Onde o dinheiro fica. Se o banco ainda não existe, ele é criado junto com a economia.' },
    { tela: '/economias/nova', alvo: campo('Contas que ela paga'), titulo: 'Contas que ela paga', texto: `${CLIQUE} para abrir a lista e marcar. Só aparecem as contas que nenhuma outra economia paga.` },
    { tela: '/economias/nova', alvo: tour('salvar'), titulo: 'Salve', texto: `Depois, para mudar algo, ${clique} na economia, na lista.` }
  ],
  fatura: [
    { tela: '/fatura', alvo: tour('importar'), titulo: 'Importe a fatura', texto: 'Baixe a fatura no aplicativo do banco e escolha-a aqui: em CSV no Nubank, sem mudar o nome do arquivo, ou em PDF no Banco do Brasil. Dá para enviar vários de uma vez.' },
    { tela: '/fatura', alvo: tour('bancos'), titulo: 'Escolha o banco', texto: 'Cada banco tem as próprias faturas. Por enquanto, Nubank e Banco do Brasil.' },
    { tela: '/fatura', alvo: tour('a-categorizar'), titulo: 'Categorize o que faltou', texto: 'Aqui ficam os gastos que o app não identificou. A sua escolha vale para o estabelecimento nos próximos meses, menos nos Pix.', vazio: 'Aparece quando houver gastos sem categoria.' },
    { tela: '/fatura', alvo: tour('evolucao'), titulo: 'Evolução dos gastos', texto: `Uma coluna por mês. ${CLIQUE} numa delas para abrir a fatura daquele mês.`, vazio: SEM_FATURA },
    { tela: '/fatura', alvo: tour('gastos'), titulo: 'Gastos por categoria', texto: `${CLIQUE} numa categoria para ver os lançamentos, buscar pelo nome ou corrigir.`, vazio: SEM_FATURA },
    { tela: '/fatura', alvo: tour('parcelas'), titulo: 'Parcelas a pagar', texto: 'O que ainda vai cair nas próximas faturas e até quando.', vazio: 'Aparece quando houver compras parceladas.' },
    { tela: '/fatura', alvo: tour('excluir-fatura'), titulo: 'Excluir fatura', texto: 'Apaga só o mês que está aberto, depois de confirmar.', vazio: SEM_FATURA }
  ],
  dados: [
    { tela: '/inicio', alvo: tour('mais'), titulo: 'Salvar no Drive', texto: 'Nos três pontos, entre com o Google e use Salvar no Drive. Um ponto amarelo avisa quando falta salvar.' },
    { tela: '/configuracoes', alvo: tour('backup'), titulo: 'Backup em arquivo', texto: `${web ? 'Os dados ficam só neste navegador, e limpar os dados do site apaga tudo. ' : ''}Baixe uma cópia de vez em quando ou restaure uma anterior.` },
    { tela: '/configuracoes', alvo: tour('drive'), titulo: 'Google Drive', texto: 'Em outro aparelho, entre com a mesma conta e recupere os seus dados por aqui.', vazio: 'Aparece quando o login com o Google está disponível.' }
  ]
}
