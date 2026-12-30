# Desenvolvimento

Como rodar, testar e gerar o Controle Financeiro. A apresentação do produto está no [README.md](README.md).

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
| `pnpm demo` | Gera `resources/demo.db` com os dados fictícios do tour guiado, de `src/core/db/demo.ts` (abra em **Configurações → Restaurar backup…**) |

## Estrutura
| Pasta | O que tem |
|---|---|
| `src/core/` | Banco, migrações, repositórios, cálculos, planilha e acesso ao Drive, sem Node nem Electron; usado no desktop e na web |
| `src/main/` e `src/preload/` | Processo principal do Electron e a ponte com as telas |
| `src/renderer/` | Telas em React, as mesmas no desktop e na web |
| `src/shared/` | Tipos, validações e funções usados em todas as partes |
| `src/web/` | O que é só da versão web: SQLite no navegador, armazenamento, login e uso sem internet |
| `tests/` | Testes automatizados |

No desenvolvimento, o desktop usa um banco separado do app instalado: `%APPDATA%\controle-financeiro\financeiro.db`.

## Versão web
As mesmas telas do desktop, rodando no navegador e sem servidor: o banco SQLite fica guardado no próprio navegador (IndexedDB). Está em construção. Já funcionam os cadastros, o resumo do mês, o backup, a restauração, o layout para celular, o login e a sincronização com o Google Drive, com a planilha de resumo; falta a publicação, descrita em [CLOUDFARE-DEPLOY-PLAN.md](CLOUDFARE-DEPLOY-PLAN.md).

1. Instale as dependências: `pnpm install`.
2. Inicie o servidor: `pnpm dev:web`.
3. Abra [http://localhost:5173](http://localhost:5173).

A porta 5173 é fixa, porque os dados e o login do Google ficam ligados ao endereço. Se ela estiver ocupada, o comando falha.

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

## Credenciais do Google
O login e o envio para o Google Drive são opcionais. O build precisa das credenciais de um projeto do Google Cloud:
1. Crie um projeto em [console.cloud.google.com](https://console.cloud.google.com) e ative a **Google Drive API**.
2. Configure a tela de consentimento (público externo) com os escopos `openid`, `email` e `drive.file`, e publique o app como **Em produção**. Em modo de teste, o acesso expira em 7 dias.
3. Crie um cliente OAuth do tipo **App para computador**.
4. Copie `.env.example` para `.env` e preencha `DESKTOP_GOOGLE_CLIENT_ID` e `DESKTOP_GOOGLE_CLIENT_SECRET`. O `.env` não vai para o Git.
5. Para a versão web, crie outro cliente OAuth no mesmo projeto, do tipo **Aplicativo da Web**, com a origem `http://localhost:5173`, e preencha `WEB_GOOGLE_CLIENT_ID`.

As variáveis `DESKTOP_*` só entram no app desktop e as `WEB_*`, só na versão web. **A web não usa segredo:** tudo no build dela é público, então ignore o segredo que o Google mostra ao criar o cliente. Por isso o acesso vale cerca de uma hora e, depois, a janela do Google abre de novo ao sincronizar.

Sem o `.env`, o app é gerado sem login e sem sincronização.

## Lançar uma versão
1. Descreva as mudanças no [CHANGELOG.md](CHANGELOG.md) e atualize `version` no `package.json`.
2. Rode `pnpm typecheck` e `pnpm test`.
3. Faça o commit, crie a tag anotada e envie os dois: `git tag -a vX.Y.Z -m vX.Y.Z` e `git push origin main vX.Y.Z`.
4. Gere o instalador com `pnpm dist`. Ele sai em `dist/`, sem assinatura digital, então o Windows pode mostrar um aviso ao abrir. Com o `.env` preenchido, ele inclui o login do Google.
