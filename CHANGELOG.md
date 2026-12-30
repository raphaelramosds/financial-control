# Changelog

Todas as mudanças relevantes do Controle Financeiro ficam registradas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa [versionamento semântico](https://semver.org/lang/pt-BR/).

## [2.9.0] - 2026-12-30

### Adicionado
- Botão **Pular** no tour guiado: encerra o tour e volta para a **Ajuda**.
- Em **Ajuda**, um texto curto explica como usar os tours.

### Alterado
- Em **Ajuda**, um botão de **play** começa cada tour, no lugar de **Vamos lá!**. Clicar em qualquer ponto da linha também começa.
- O **tour guiado** mostra as telas com dados fictícios, para nenhuma aparecer vazia. Os seus dados não são alterados e voltam à tela quando o tour termina.

## [2.8.0] - 2026-12-30

### Adicionado
- **Fatura do cartão** do **Banco do Brasil**: importe o PDF baixado do banco. O app lê o vencimento, as compras, as parcelas e os pagamentos e só importa se a soma conferir com o total da fatura.

## [2.7.0] - 2026-12-30

### Alterado
- Em **Ajuda**, o passo a passo escrito deu lugar ao botão **Vamos lá!** de cada seção, que faz um tour guiado: passa pelas telas do app, destaca cada parte e explica para que serve.

## [2.6.0] - 2026-12-30

### Adicionado
- **Fatura do cartão**: importe a fatura do cartão ou o extrato da conta do Nubank, em CSV. O app identifica o tipo do arquivo e mostra o total gasto, os gastos por categoria, a evolução mês a mês e, no cartão, as parcelas que faltam pagar. O que não for identificado aparece numa lista para você escolher a categoria, que passa a valer para o estabelecimento. Ao abrir uma categoria, dá para buscar os lançamentos pelo nome.
- **Ajuda**, nos três pontos do menu: um manual de uso, com o passo a passo de cada tela. Também abre em `/manual`, mesmo antes de entrar.
- A tela **Fatura do cartão** tem a lista dos bancos aceitos, por enquanto só o Nubank.
- No **Início**, o cartão **Fatura do cartão** mostra o total da mais recente de cada banco e abre essa tela.

### Alterado
- O app tem um **novo logotipo**, uma carteira sobre fundo verde: no ícone da aba, do app instalado e da janela e nas telas de abertura e de entrada.
- O **transporte** guardado pelas economias e o da planilha passam a vir das faturas do cartão. Os valores lançados à mão continuam valendo para os meses anteriores à primeira fatura importada.
- No **Início**, **Quanto sobra?** e **Quanto guardar por mês?** têm o mesmo fundo dos outros cartões; a cor fica só no ícone. O valor de **Quanto sobra?** aparece em verde, ou em vermelho quando falta, e o ícone de **Evolução do saldo bancário** também é verde. **Evolução do saldo bancário** passou para o lado de **Quanto sobra?**, e o ícone de **Quanto guardar por mês?** é azul.
- No formulário da **economia**, a lista de contas não mostra mais as que outra economia já paga.
- No **menu**, o item atual é marcado em verde, e o item sob o mouse não ganha mais fundo; o ícone continua crescendo.

### Removido
- O cartão **Maior gasto com transporte** e a tela para lançar esses gastos à mão.
- Em **Editar conta**, o campo **Paga pela economia**. A escolha continua em **Economias**, e as contas já ligadas a uma economia não mudam.

## [2.5.1] - 2026-12-30

### Alterado
- No **menu**, a marca do item atual não desliza mais: muda direto para o ícone escolhido.

## [2.5.0] - 2026-12-30

### Alterado
- O **menu** é uma barra flutuante, translúcida e bem arredondada, só com ícones: **Início**, **Contas**, **Receitas** e três pontos. A marca do item atual desliza até o escolhido.
- Os **três pontos** abrem **Salvar no Drive** (ou **Entrar com o Google**, para o visitante), **Configurações** e, no app instalado, **Sair da aplicação**. Um ponto amarelo neles indica quando falta salvar.
- As **Economias** saíram do menu e se abrem pelo cartão **Quanto guardar por mês?**, no Início.
- No **Início**, **Quanto sobra?** tem a mesma cor de fundo de **Quanto guardar por mês?**, e **Maior gasto com transporte** vem antes de **Reserva de emergência**.

## [2.4.1] - 2026-12-30

### Corrigido
- No **Início**, com o tema escuro, o cartão **Evolução do saldo bancário** aparecia branco. Agora tem o mesmo fundo de **Reserva de emergência** e **Maior gasto com transporte**.

## [2.4.0] - 2026-12-30

### Adicionado
- **Como se chega a "Quanto sobra?"**: ao clicar no cartão, no Início, ou no valor, em Economias, uma janela mostra as receitas e o que é descontado: as economias, com o que cada uma paga, e as contas sem economia.
- Em **Contas**, um **triângulo amarelo** avisa quando faltam um ou dois dias para o vencimento.
- **Transições** ao mudar de tela, abrir e fechar janelas, trocar o mês em Contas e filtrar por conta bancária em Economias. Quem ativou a redução de movimento no aparelho não as vê.
- **Economias** mostra também quanto sobra para guardar.

### Alterado
- O **Início** tem ícones e cores nos cartões. **Quanto guardar por mês?** fica ao lado de **Quanto sobra?**, e **Gastos por categoria** mostra a parte de cada uma, numa barra e em porcentagem.
- Nos **formulários** e nas janelas de lançamento por mês, os botões ficam no topo, sempre à vista, e o de excluir é só uma lixeira.
- As listas de contas mostram a **data do vencimento** completa, como 05/01/2027, no lugar do dia. Sem vencimento informado, não mostram mais o aviso.
- Em **Contas**, os ícones da situação têm fundo colorido, sem borda.
- Na escolha do banco de uma economia, a opção de cadastrar outro se chama **+ Novo Banco**.

## [2.3.0] - 2026-12-28

### Alterado
- No computador, o **menu** é um dock: uma caixa compacta embaixo, ao centro, com os itens lado a lado, sem espaços entre eles, e o nome embaixo do ícone. O item do Google Drive se chama só **Drive**: a situação aparece ao passar o mouse, e um ponto amarelo indica quando falta salvar.
- No **computador**, textos, campos, botões, cartões e menu ficaram menores. Celulares e tablets não mudam de tamanho.
- Nos **formulários**, só o ícone do valor ou saldo é colorido; os demais ficam em cinza, mesmo com o campo em uso. Ao abrir um formulário de banco, conta, economia ou receita, nenhum campo vem selecionado.

## [2.2.0] - 2026-12-28

### Adicionado
- **Conta pontual**, para o que se paga uma vez só, como o IPVA. Em **Nova conta**, escolha **Pontual** em Repetição e informe a data: a conta aparece e entra nos cálculos só naquele mês, e fica fora da reserva de emergência.

### Alterado
- **Tema escuro ou claro**, à escolha em **Configurações → Aparência**, ou igual ao do aparelho. O escuro é o padrão. Cada um tem uma cor de fundo só: branco no claro e quase preto no escuro. O menu fica numa faixa verde de ponta a ponta, no topo ou, no celular, embaixo, e a cor fica também para os ícones dos formulários, em vermelho em Contas e em verde nas outras telas, e para os botões de cadastrar e salvar, sempre verdes.
- **Salvar no Google Drive** pede confirmação e explica o que será substituído no Drive.
- As **listagens** de contas, receitas e economias não têm mais uma caixa em volta: só uma linha embaixo de cada item. No celular, as linhas são mais baixas e com letra menor.
- Em **Contas**, o total do mês fica à esquerda, na mesma linha da escolha do mês em telas largas.
- **Nova economia** permite cadastrar o banco ali mesmo, escolhendo **Novo banco** na lista. O botão **Novo banco** saiu de Economias e fica em **Saldos por mês**, e a escolha do banco foi para o lado do **+**.
- As **contas que uma economia paga** são marcadas numa lista que abre no próprio formulário, sem mudar de página. Na edição, a escolha é gravada ao salvar a economia.
- Fora do celular, o botão **+** das listas mostra também **Cadastrar**, e os botões de excluir têm a borda vermelha.
- O **cabeçalho** das telas mostra o ícone do menu ao lado do título.
- Nos **formulários**, o campo em uso não ganha mais um contorno: a linha muda de fundo e o ícone, de cor. Nas opções lado a lado, como **Repetição** e **Tema**, a ativa é cinza, para não se confundir com o botão **Salvar**.
- Em celulares muito estreitos, os nomes dos campos não quebram mais no meio da palavra.
- O **menu** tem a mesma largura do conteúdo no computador, e todos os itens mostram o nome junto do ícone, inclusive no celular.

## [2.1.0] - 2026-12-28

### Alterado
- **Menu mais compacto.** O menu lateral e a gaveta do celular deram lugar a uma barra de ícones. No computador ela fica no topo, ao centro: as telas em verde e, ao lado, em cinza, **Salvar no Google Drive**, **Configurações** e **Sair**. O nome de cada tela aparece ao passar o mouse. No celular fica embaixo, com tudo numa barra só, some enquanto o teclado está aberto e mostra um ponto amarelo quando há alterações fora do Drive.
- **Formulários com visual novo.** Os campos ficam em linha, com ícone, nome à esquerda e valor à direita, agrupados em cartões. O valor em dinheiro aparece em destaque, a linha em uso muda de cor e as opções de ligar e desligar viraram interruptores. Vale para contas, receitas, economias, bancos, Configurações e os lançamentos por mês.
- Os botões de criar conta, receita e economia mostram só o **+**.
- **Contas** e **Receitas** têm cores próprias, na lista e nos formulários: vermelho para o que sai e verde para o que entra.
- **Sincronizar dados** agora se chama **Salvar no Google Drive**, e o texto abaixo do botão diz se os dados já estão no Drive. Configurações explica para que serve a cópia.
- **Economias** e **Nova economia** explicam o que é uma economia, e os campos ganharam dicas: a diferença entre guardar na caixinha e na conta, o que entra no valor por mês e quais contas ela paga.
- A opção de transporte das economias diz quanto separa por mês e por quê: o valor do mês de maior gasto, para o próximo já estar coberto.
- **Transporte** aparece como gastos com Uber, 99 e outros apps, no Início e na tela dos lançamentos. Sem nenhum gasto, o cartão do Início convida a lançar.

## [2.0.0] - 2026-12-27

### Alterado
- **Visual e navegação novos.** O menu tem **Início**, **Contas**, **Receitas** e **Economias**, com **Configurações** no fim. No celular ele abre e fecha pelo botão do topo, presente em todas as telas, com o de voltar em destaque no lado direito; no computador fica sempre à esquerda. O fundo verde-escuro o separa do conteúdo. Os cadastros abrem em telas próprias, no lugar das janelas. Em tablets, notebooks e monitores, as telas usam a largura disponível, com cartões e campos lado a lado.
- **Contas** mostra o que há para pagar em cada mês; ao mudar de mês, o botão **Mês atual** traz de volta. Cada conta abre para editar ou excluir, e **Nova conta** fica no topo. Cada conta pode ser marcada como **paga** no mês (visto verde); as outras mostram um relógio cinza até o vencimento e, a partir dele, um calendário com X vermelho, e o topo mostra quanto já foi pago e quanto falta. O cadastro, nas contas parceladas, pede o **valor da parcela** no lugar do valor total.
- **Receitas** e **Economias** também têm o botão de criar no topo, ao lado do de voltar.
- Nos **formulários**, todos os campos ficam à vista e os obrigatórios vêm primeiro, com um asterisco.
- **Economias** mostra todas as economias numa tabela, da maior para a menor, e tocar numa linha abre a economia. Uma lista de seleção mostra só as de um banco, com o saldo dele. A tela também lista as contas que nenhuma economia paga.
- **"Quanto sobra?"** desconta todas as contas do mês. Antes, as contas mensais sem economia ficavam de fora, então o valor pode diminuir. A planilha acompanha a mudança.
- **Início** reúne o resumo do mês em números e substitui o Dashboard, sem gráficos nem filtro de período: reserva de emergência, quanto sobra, quanto guardar no mês, maior gasto com transporte (e em qual mês), evolução do saldo bancário e gastos por categoria (um toque mostra as contas de cada uma). O transporte por aplicativo e os saldos por mês abrem pelos cartões. O botão **Exportar planilha** saiu; a planilha de resumo continua sendo enviada ao Google Drive em **Sincronizar dados**.

### Adicionado
- **Dia do vencimento** obrigatório nas contas. As já cadastradas ficam sem o dia até serem editadas e mostram "Informe o vencimento". Backups e dados do Drive gravados por esta versão não abrem em versões anteriores.

## [1.1.0] - 2026-12-27

### Adicionado
- **Sincronizar dados** envia também a planilha **Resumo financeiro.xlsx** para a pasta "Controle Financeiro" do Google Drive, com quanto sobra, receitas, gastos por categoria e um resumo das contas a prazo. Só valores, sem gráficos. Cada sincronização substitui a planilha anterior.

## [1.0.1] - 2026-12-27

### Alterado
- A tela de login mostra o logotipo do app e ficou mais simples, só com os botões **Entrar com o Google** e **Continuar como visitante**.

## [1.0.0] - 2026-12-27

### Adicionado
- **Login opcional com o Google**, pelo navegador. Quem não quiser entrar usa o app **como visitante**, sem Google Drive, e pode entrar depois. A sessão fica salva e, depois do primeiro login, o app funciona sem internet. Cada conta tem o seu banco de dados; os dados que já existem ficam com a primeira conta que entrar.
- Botão **Sincronizar dados** na barra lateral, que envia o banco de dados para a pasta "Controle Financeiro" do Google Drive do usuário. Se os dados do Drive foram alterados por outro computador, o app pede confirmação antes de substituir.
- **Recuperar dados (Google Drive)** em Configurações, que substitui os dados locais pelos do Drive e guarda antes uma cópia dos atuais.

### Alterado
- Restaurar um backup recusa arquivos corrompidos ou de uma versão mais nova do app e, se o novo banco não abrir, mantém os dados anteriores.

## [0.6.0] - 2026-12-27

### Adicionado
- Categoria **A prazo** nas contas fixas, com o valor total da compra, o **número de parcelas** e o **mês em que começou**. Nos totais do mês (contas fixas, salário líquido, economias e "Quanto sobra?") entra só a parcela do mês, e nada antes de começar ou depois de quitada. A meta da reserva de emergência não considera as contas a prazo.
- "Quanto sobra?" desconta também as parcelas que nenhuma economia paga. As que estão numa economia já fazem parte do valor dela.
- Gráfico **Contas a prazo** no Dashboard, com o valor das parcelas em cada mês, do mês atual em diante e um tom de vermelho para cada conta (quanto maior a parcela, mais escuro). A planilha exportada traz a mesma tabela e o gráfico.

### Alterado
- No Dashboard, o cartão "Salário líquido" deu lugar a **"Quanto sobra?"**.
- No Dashboard, os gastos com transporte ficam por último, e "Contas e receitas fixas" aparece ao lado de "Contas a prazo".

## [0.5.0] - 2026-12-05

### Alterado
- No formulário de uma economia, o campo **Tipo de valor** (valor fixo / calculado, com as regras "Fatura cartão" e "Contas à vista") deu lugar a uma caixa de seleção das **contas incluídas**: marque as contas fixas que a economia paga e, se quiser, o **maior gasto mensal com transporte**. O valor da economia é a soma das contas marcadas, do transporte e de um **valor fixo por mês** opcional; o formulário mostra o total enquanto você marca.
- Cada conta fixa é paga por uma economia só: marcar uma conta que está em outra economia a transfere. No formulário da conta fixa, "Pagar pela economia" aparece para qualquer categoria e lista todas as economias.
- As economias existentes são convertidas automaticamente, mantendo os valores: "Fatura cartão" passa a incluir as assinaturas e o transporte, "Contas à vista" mantém as contas vinculadas e as de valor fixo continuam com o mesmo valor.

## [0.4.1] - 2026-12-01

### Alterado
- O botão **Exportar planilha** aparece só no Dashboard. O filtro de período (De/Até) vale para a planilha inteira.
- A planilha voltou a ter a aba **Dashboard**, com os indicadores, as economias (barras na cor de cada banco), contas × receitas fixas e os gastos com transporte, todos com tabela e gráfico. A ordem das abas agora é Dashboard, Orçamento e Contas bancárias.
- O gráfico de transporte fica só na aba Dashboard. A aba Orçamento mantém apenas a tabela.
- Os indicadores da planilha usam texto normal, sem negrito.
- O nome sugerido para o arquivo traz a data e a hora local da exportação: `controle-financeiro-AAAA-MM-DD_HH-MM-SS.xlsx`. O mesmo horário aparece no "Gerado em" de cada aba.

## [0.4.0] - 2026-12-01

### Adicionado
- Exportação de uma **planilha do Excel (.xlsx)** com as abas **Orçamento** e **Contas bancárias**:
  - **Orçamento:** resumo, receitas fixas, contas fixas, contas por categoria, economias (com % CDI e observações) e transporte por mês, com gráficos de pizza de receitas, de contas por categoria e da distribuição das economias.
  - **Contas bancárias:** resumo, saldo por banco no mês atual e saldo de cada banco mês a mês, com gráficos de barras por banco, da evolução do saldo total (linha) e do saldo por banco e mês (colunas empilhadas).
  - Os gráficos são nativos do Excel e ficam ligados às células. As linhas de total usam fórmulas `SOMA`, e os valores saem formatados em R$.
- Botão **Exportar planilha** no Dashboard, no Orçamento mensal e em Contas bancárias.

## [0.3.1] - 2026-12-01

### Alterado
- O cursor vira "mãozinha" sobre os itens da barra lateral.

### Removido
- Exportação de relatórios em **PDF** (botão "Exportar PDF" no Dashboard, no Orçamento mensal e em Contas bancárias).

## [0.3.0] - 2026-11-28

### Adicionado
- Botão **Sair da aplicação** no rodapé da barra lateral.
- Atalhos no Dashboard: o cartão "Evolução saldo bancário" abre Contas bancárias, e os gráficos de economias, contas e receitas e transporte ganham um ícone de configuração que abre o Orçamento mensal já na seção correspondente.

### Alterado
- Em Contas bancárias, o cartão Bancos aparece antes de "Saldo de fechamento por mês".
- No formulário do banco, as cores sugeridas e a cor personalizada ficam na mesma linha, e "Automática" ganha uma linha própria.

## [0.2.0] - 2026-11-28

### Alterado
- **Caixinhas viraram Economias**: a economia é o valor a guardar por mês e pode ficar numa caixinha ou direto na conta bancária ("Guardar em"). Os dados existentes são migrados automaticamente, e backups anteriores continuam podendo ser restaurados.
- O Dashboard foi reorganizado em torno de **"Quanto devo guardar por mês?"**: o gráfico das economias vem logo abaixo dos cartões, e clicar numa economia calculada mostra o que ela soma (contas fixas e o maior mês de transporte).
- Os cartões "Saldo das contas bancárias" e "Evolução do saldo total" saíram do Dashboard. O gráfico de transporte ocupa esse espaço.
- A tela de Configurações usa a largura total da página.

## [0.1.0] - 2026-11-28

Primeira versão do app desktop (Electron + SQLite).

### Adicionado
- **Orçamento mensal:** contas fixas com categoria (Assinatura, À vista), receitas fixas, gastos com aplicativos de transporte por mês e caixinhas com valor fixo ou calculado ("Fatura cartão" e "Contas à vista"), além do cálculo de "Quanto sobra?".
- **Contas bancárias:** cadastro de bancos com cor (de marca, automática ou escolhida) e saldo de fechamento por banco e mês.
- **Lançamentos mensais em calendário anual:** transporte e saldos são lançados num calendário de 12 meses, um formulário por mês.
- **Dashboard:** cartões de salário líquido, meta da reserva de emergência e evolução do saldo bancário, gráficos de caixinhas (na cor do banco), contas × receitas fixas (clique para ver os lançamentos) e transporte por aplicativo, e filtro de período De/Até.
- **Relatórios em PDF** do Dashboard, do orçamento e dos saldos.
- **Backup e restauração** manuais do banco de dados e opção **Apagar dados**, que exige digitar APAGAR e guarda uma cópia de segurança antes.
- Campos de valor com máscara de moeda, edição ao clicar na linha (com "Excluir" dentro do formulário) e paleta verde/vermelha nos gráficos e no tema.
- Ícone do app, tela de abertura (splash) e instalador para Windows.
- Gerador de banco de demonstração (`pnpm demo`).

[2.0.0]: https://github.com/raphaelramosds/financial-control/compare/v1.2.0...v2.0.0
[1.1.0]: https://github.com/raphaelramosds/financial-control/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/raphaelramosds/financial-control/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/raphaelramosds/financial-control/compare/v0.6.0...v1.0.0
[0.6.0]: https://github.com/raphaelramosds/financial-control/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/raphaelramosds/financial-control/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/raphaelramosds/financial-control/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/raphaelramosds/financial-control/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/raphaelramosds/financial-control/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/raphaelramosds/financial-control/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/raphaelramosds/financial-control/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/raphaelramosds/financial-control/releases/tag/v0.1.0
