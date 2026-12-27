# Controle Financeiro

App desktop para controle financeiro pessoal: orçamento mensal (contas fixas, receitas, transporte, economias), saldos bancários mensais e dashboard.

### Dashboard
Indicadores do mês, quanto guardar em cada economia, contas × receitas fixas e gastos com transporte, com filtro de período e exportação para planilha.

![Dashboard](docs/screenshots/dashboard.png)

### Orçamento mensal
Contas fixas, receitas fixas e economias mensais, com o cálculo de quanto sobra.

![Orçamento mensal](docs/screenshots/orcamento.png)

### Contas bancárias
Bancos cadastrados e o saldo de fechamento de cada mês, com a evolução em relação ao mês anterior.

![Contas bancárias](docs/screenshots/contas-bancarias.png)

## Requisitos
- Node.js ≥ 22.12
- pnpm (versão fixada em `packageManager`)

## Comandos
| Comando | O que faz |
|---|---|
| `pnpm install` | Instala dependências e baixa o binário do Electron |
| `pnpm dev` | Abre o app em modo desenvolvimento (HMR) |
| `pnpm dev:web` | Abre a versão web (protótipo) em `http://localhost:5173` |
| `pnpm test` | Testes das regras de cálculo e dos repositórios, com o SQLite do desktop e o da web |
| `pnpm typecheck` | Checagem de tipos (main/preload, renderer e web) |
| `pnpm build` | Build de produção em `out/` |
| `pnpm build:web` | Build da versão web em `dist-web/` |
| `pnpm dist` | Gera o instalador Windows em `dist/` |
| `pnpm db:generate --name <nome>` | Gera uma nova migração a partir de `src/core/db/schema.ts` |
| `pnpm demo` | Gera `resources/demo.db` com dados fictícios para demonstração (abra em **Configurações → Restaurar backup…**) |

## Versão web (protótipo)
A versão web está em construção. Por enquanto há só uma página de teste, que verifica o banco no navegador e o acesso ao Google Drive; as telas do app ainda não estão nela.

1. Instale as dependências: `pnpm install`.
2. Inicie o servidor: `pnpm dev:web`.
3. Abra [http://localhost:5173](http://localhost:5173). O teste do banco roda sozinho; recarregue a página para confirmar que os dados persistem.

A porta 5173 é fixa, porque faz parte do endereço autorizado no Google. Se ela estiver ocupada, o comando falha: feche o outro programa e tente de novo.

### Testar o Google Drive (opcional)
1. No mesmo projeto do Google Cloud usado pelo desktop (veja [Login e Google Drive](#login-e-google-drive)), crie um cliente OAuth do tipo **Aplicativo da Web**.
2. Em **Origens JavaScript autorizadas**, adicione `http://localhost:5173`.
3. No `.env`, preencha `VITE_GOOGLE_CLIENT_ID` com o ID do cliente. **Não coloque o segredo**: tudo que começa com `VITE_` pode ir para o navegador.
4. Reinicie o `pnpm dev:web` e clique em **Entrar com o Google e testar**.

O teste só lê os dados enviados pelo desktop. O envio usa um arquivo separado, apagado no fim.

### Conferir o build de produção
```
pnpm build:web
pnpm exec vite preview --config vite.web.config.ts
```
A página abre no mesmo endereço; pare o `pnpm dev:web` antes.

## Login e Google Drive
O login é opcional: dá para continuar como visitante, só com os dados locais. Quem entra com a conta Google usa **Sincronizar dados** (barra lateral) para enviar o banco e uma planilha de resumo (quanto sobra, receitas, gastos por categoria e contas a prazo) à pasta "Controle Financeiro" do seu Drive. **Configurações → Recuperar dados (Google Drive)** traz o banco de volta. O app só acessa os arquivos que ele mesmo criou (escopo `drive.file`).

O build precisa das credenciais de um projeto do Google Cloud:
1. Crie um projeto em [console.cloud.google.com](https://console.cloud.google.com) e ative a **Google Drive API**.
2. Configure a tela de consentimento (público externo) com os escopos `openid`, `email` e `drive.file`, e publique o app como **Em produção**. Em modo de teste, o acesso expira em 7 dias.
3. Crie um cliente OAuth do tipo **App para computador**.
4. Copie `.env.example` para `.env` e preencha o ID e o segredo do cliente. O `.env` não vai para o Git.

Sem o `.env`, o app é gerado sem login e sem sincronização.

## Backup e Recuperação
Os dados ficam em `%APPDATA%\Controle Financeiro\financeiro.db` (app instalado). O backup em arquivo é manual, em **Configurações → Backup**. Detalhes de backup, restauração e migração para outro computador em [BACKUP.md](BACKUP.md).
