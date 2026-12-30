# Controle Financeiro

App para controle financeiro pessoal, no computador e no navegador: contas, receitas, economias por banco e o resumo do mês.

O menu é uma barra flutuante embaixo, com os ícones de **Início**, **Contas**, **Receitas** e três pontos, que abrem **Salvar no Drive** (ou **Entrar com o Google**, para o visitante), **Configurações** e, no app instalado, **Sair da aplicação**. As **Economias** se abrem pelo cartão **Quanto guardar por mês?**, no Início. O tema, escuro ou claro, se escolhe em **Configurações → Aparência**.

### Início
O resumo do mês em números: quanto sobra, quanto guardar, evolução do saldo bancário, maior gasto com transporte (Uber, 99 e outros apps), reserva de emergência e gastos por categoria, com a parte de cada uma. Clique num cartão com seta para ver os detalhes ou, no transporte e nos saldos, lançar os valores de cada mês.

![Início](docs/screenshots/inicio.png)

Em **Quanto sobra?**, o detalhe mostra as receitas e o que é descontado: as economias, com o que cada uma paga, e as contas que nenhuma economia paga.

![Quanto sobra?](docs/screenshots/quanto-sobra.png)

### Contas
O que há para pagar em cada mês, com a data do vencimento e o andamento das parcelas. Uma conta pode se repetir **todo mês**, ser **parcelada** ou **pontual**, cobrada uma vez só, na data que você escolher. **Clique numa conta** para editar ou excluir e no círculo dela para marcar como paga:
- **visto verde:** paga;
- **relógio cinza:** ainda não venceu;
- **triângulo amarelo:** vence em até dois dias;
- **calendário vermelho:** vence hoje ou já venceu e não foi paga.

![Contas](docs/screenshots/contas.png)

O botão **+ Cadastrar** (só **+** no celular) cria uma conta; receitas e economias funcionam do mesmo jeito. Nos formulários, cada linha é um campo, e só o ícone do valor é colorido. **Salvar** e a lixeira, para excluir, ficam no topo, sempre à vista:

![Formulário de conta](docs/screenshots/conta.png)

### Receitas
O que entra todo mês, como salário e renda extra, em verde.

### Economias
Uma economia é o dinheiro que você separa todo mês para um objetivo ou para pagar contas, como "Saúde" para o plano e a academia. A tela mostra quanto guardar por mês, da maior economia para a menor, onde guardar e quais contas cada uma paga, além de quanto sobra para guardar; clique nesse valor para ver o detalhe. Escolha um banco na lista, ao lado de **+ Cadastrar**, para ver só as economias e o saldo dele. O banco pode ser cadastrado junto com a economia, em **+ Novo Banco**.

![Economias](docs/screenshots/economias.png)

## No navegador
A versão web tem as mesmas telas e se adapta ao celular. Os dados ficam guardados no próprio navegador, sem servidor, e o app pode ser instalado e aberto sem internet; só o login e o envio para o Drive precisam de conexão. A publicação ainda não foi feita.

- **Os dados ficam só naquele navegador.** Limpar os dados do site apaga tudo, então faça backups.
- **Uma aba por vez.** Abrir o app em outra aba mostra um aviso, com a opção de passar a usá-lo nela.
- **Os dados vão e voltam do desktop.** Faça um backup em um e abra o arquivo no outro, em **Configurações → Restaurar backup…**.

## Google Drive
O login é opcional: dá para continuar como visitante, só com os dados locais. Quem entra com a conta Google usa **Salvar no Drive**, nos três pontos do menu, que ganham um ponto amarelo quando há alterações por salvar, para enviar o banco e uma planilha de resumo (quanto sobra, receitas, gastos por categoria e contas a prazo) à pasta "Controle Financeiro" do seu Drive. **Configurações → Recuperar dados (Google Drive)** traz o banco de volta. O app só acessa os arquivos que ele mesmo criou (escopo `drive.file`).

## Backup e Recuperação
Os dados ficam em `%APPDATA%\Controle Financeiro\financeiro.db` (app instalado). O backup em arquivo é manual, em **Configurações → Backup**. Detalhes de backup, restauração e migração para outro computador em [BACKUP.md](BACKUP.md).

Backups e dados do Drive gravados pela versão 2.0.0 não abrem nas anteriores. Atualize o app em todos os computadores antes de sincronizar. As contas pontuais, criadas a partir da 2.2.0, aparecem como mensais nas versões anteriores.

## Versões
O que mudou em cada versão está no [CHANGELOG.md](CHANGELOG.md).

## Desenvolvimento
Como rodar, testar e gerar o app está no [DEVELOPMENT.md](DEVELOPMENT.md).
