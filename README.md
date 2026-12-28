# Controle Financeiro

App para controle financeiro pessoal, no computador e no navegador: contas, receitas, economias por banco e o resumo do mês.

O menu é uma barra com ícones e nomes: no computador fica no topo, com **Salvar no Google Drive**, **Configurações** e **Sair** à direita; no celular, embaixo. O tema, escuro ou claro, se escolhe em **Configurações → Aparência**.

### Início
O resumo do mês em números: reserva de emergência, quanto sobra, quanto guardar, maior gasto com transporte (Uber, 99 e outros apps), evolução do saldo bancário e gastos por categoria. Clique num cartão com seta para ver os detalhes ou, no transporte e nos saldos, lançar os valores de cada mês.

![Início](docs/screenshots/inicio.png)

### Contas
O que há para pagar em cada mês, com o dia do vencimento e o andamento das parcelas. Uma conta pode se repetir **todo mês**, ser **parcelada** ou **pontual**, cobrada uma vez só, na data que você escolher. **Clique numa conta** para editar ou excluir e no círculo dela para marcar como paga:
- **visto verde:** paga;
- **relógio cinza:** ainda não venceu;
- **calendário vermelho:** venceu e não foi paga.

![Contas](docs/screenshots/contas.png)

O botão **+** cria uma conta; receitas e economias funcionam do mesmo jeito. Nos formulários, cada linha é um campo, com o valor em destaque:

![Formulário de conta](docs/screenshots/conta.png)

### Receitas
O que entra todo mês, como salário e renda extra, em verde.

### Economias
Uma economia é o dinheiro que você separa todo mês para um objetivo ou para pagar contas, como "Saúde" para o plano e a academia. A tela mostra quanto guardar por mês, da maior economia para a menor, onde guardar e quais contas cada uma paga. Escolha um banco na lista, ao lado do **+**, para ver só as economias e o saldo dele. O banco pode ser cadastrado junto com a economia, em **Novo banco**.

![Economias](docs/screenshots/economias.png)

## Requisitos
- Node.js ≥ 22.12
- pnpm (versão fixada em `packageManager`)

## Comandos
| Comando | O que faz |
|---|---|
| `pnpm install` | Instala dependências e baixa o binário do Electron |
| `pnpm dev` | Abre o app em modo desenvolvimento (HMR) |
| `pnpm dev:web` | Abre a versão web em `http://localhost:5173` |
| `pnpm test` | Testes das regras de cálculo e dos repositórios, com o SQLite do desktop e o da web |
| `pnpm typecheck` | Checagem de tipos (main/preload, renderer e web) |
| `pnpm build` | Build de produção em `out/` |
| `pnpm build:web` | Build da versão web em `dist-web/` |
| `pnpm preview:web` | Abre o build da versão web em `http://localhost:4173` |
| `pnpm dist` | Gera o instalador Windows em `dist/` |
| `pnpm db:generate --name <nome>` | Gera uma nova migração a partir de `src/core/db/schema.ts` |
| `pnpm demo` | Gera `resources/demo.db` com dados fictícios para demonstração (abra em **Configurações → Restaurar backup…**) |

## Versão web
As mesmas telas do desktop, rodando no navegador e sem servidor: o banco SQLite fica guardado no próprio navegador. Está em construção. Já funcionam os cadastros, o resumo do mês, o backup, a restauração, o layout para celular, o login e a sincronização com o Google Drive, com a planilha de resumo; falta a publicação.

1. Instale as dependências: `pnpm install`.
2. Inicie o servidor: `pnpm dev:web`.
3. Abra [http://localhost:5173](http://localhost:5173).

Para usar os dados do desktop, faça um backup nele e abra o arquivo na web em **Configurações → Restaurar backup…**. O caminho inverso também funciona.

- **Os dados ficam só naquele navegador.** Limpar os dados do site apaga tudo, então faça backups.
- **Uma aba por vez.** Abrir o app em outra aba mostra um aviso, com a opção de passar a usá-lo nela.
- **A porta 5173 é fixa,** porque os dados e o login do Google ficam ligados ao endereço. Se ela estiver ocupada, o comando falha.

### Abrir no celular
Com o celular na mesma rede Wi-Fi, rode `pnpm dev:web --host` e abra no celular o endereço **Network** mostrado no terminal. Se o Windows perguntar, permita o acesso em redes privadas. Use só para testar, como visitante: o Google não aceita login nesse endereço, os dados ficam presos a ele e a proteção contra duas abas é reduzida.

### Conferir o build de produção
```
pnpm build:web
pnpm preview:web
```
Abra [http://localhost:4173](http://localhost:4173). É outro endereço, então os dados são separados dos de `pnpm dev:web`, e o login só funciona se você autorizar essa origem no Google Cloud.

### Uso sem internet e versões novas
No build de produção, o app pode ser instalado e abre sem internet; só o login e a sincronização precisam de conexão. Quando há uma versão nova, um aviso oferece **Atualizar**. Até lá, a versão atual continua funcionando.

## Login e Google Drive
O login é opcional: dá para continuar como visitante, só com os dados locais. Quem entra com a conta Google usa **Salvar no Google Drive** (no menu) para enviar o banco e uma planilha de resumo (quanto sobra, receitas, gastos por categoria e contas a prazo) à pasta "Controle Financeiro" do seu Drive. **Configurações → Recuperar dados (Google Drive)** traz o banco de volta. O app só acessa os arquivos que ele mesmo criou (escopo `drive.file`).

O build precisa das credenciais de um projeto do Google Cloud:
1. Crie um projeto em [console.cloud.google.com](https://console.cloud.google.com) e ative a **Google Drive API**.
2. Configure a tela de consentimento (público externo) com os escopos `openid`, `email` e `drive.file`, e publique o app como **Em produção**. Em modo de teste, o acesso expira em 7 dias.
3. Crie um cliente OAuth do tipo **App para computador**.
4. Copie `.env.example` para `.env` e preencha `DESKTOP_GOOGLE_CLIENT_ID` e `DESKTOP_GOOGLE_CLIENT_SECRET`. O `.env` não vai para o Git.
5. Para a versão web, crie outro cliente OAuth no mesmo projeto, do tipo **Aplicativo da Web**, com a origem `http://localhost:5173`, e preencha `WEB_GOOGLE_CLIENT_ID`.

As variáveis `DESKTOP_*` só entram no app desktop e as `WEB_*`, só na versão web. **A web não usa segredo:** tudo no build dela é público, então ignore o segredo que o Google mostra ao criar o cliente. Por isso o acesso vale cerca de uma hora e, depois, a janela do Google abre de novo ao sincronizar.

Sem o `.env`, o app é gerado sem login e sem sincronização.

## Backup e Recuperação
Os dados ficam em `%APPDATA%\Controle Financeiro\financeiro.db` (app instalado). O backup em arquivo é manual, em **Configurações → Backup**. Detalhes de backup, restauração e migração para outro computador em [BACKUP.md](BACKUP.md).

Backups e dados do Drive gravados pela versão 2.0.0 não abrem nas anteriores. Atualize o app em todos os computadores antes de sincronizar. As contas pontuais, criadas a partir da 2.2.0, aparecem como mensais nas versões anteriores.

## Versões
O que mudou em cada versão está no [CHANGELOG.md](CHANGELOG.md).
