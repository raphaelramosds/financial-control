# Plano: versão web no Cloudflare, mantendo o desktop

**Resultado:** PWA em `https://financeiro.raphaelr.dev`, sem servidor. O app Electron continua funcionando, com a mesma interface e o mesmo formato `.db`.

**Situação em 27/12/2026:** etapas 1 a 5 com commit na branch `web-prototipo`. Próxima: etapa 6.

## 1. Protótipo — concluído
- O banco roda no navegador com `sql.js`, passa nos mesmos testes do desktop e persiste no IndexedDB. O `.db` vai e volta entre os dois.
- Login, envio e download no Drive funcionam sem servidor, e a web abre o arquivo enviado pelo desktop.

## 2. Núcleo compartilhado — concluído
- `src/core/` reúne banco, migrações, repositórios, cálculos, Excel e acesso ao Drive, sem Node nem Electron (um teste garante isso).
- Na web, `src/web/sqlite.ts` substitui o `better-sqlite3`; o desktop mantém o driver atual.
- `pnpm dev:web` e `pnpm build:web` já existem; `pnpm dev` e `pnpm dist` não mudaram.
- Conferido no desktop em 27/12/2026: sincronização com o Drive real e planilha exportada aberta no Excel.

## 3. Telas no navegador, como visitante — concluído
- As telas do desktop rodam na web com a mesma `Api`; a parte que só lida com dados é compartilhada em `src/core/api.ts`.
- Cada alteração só é confirmada depois de gravada no IndexedDB. Se a gravação falhar, a alteração é desfeita e a pessoa é avisada.
- O app funciona em uma aba por vez, com a opção "Usar nesta aba"; a aba antiga não consegue mais gravar.
- Backup e Excel por download, e restauração por upload. As últimas 5 cópias automáticas ficam em Configurações → Backup.
- Conferido no Edge: cadastro, recarga, backup, restauração de um `.db` do desktop, Excel e duas abas. Faltam Firefox, Chrome e Safari (etapa 7).

## 4. Uso no celular — concluído
- **Navegação:** abaixo de 896 px, barra inferior no lugar da lateral.
- **Páginas e tabelas:** título e filtros empilhados; contas e economias mostram os detalhes abaixo do nome; calendário em 2 colunas.
- **Formulários:** em tela cheia, com uma coluna e o rodapé sempre à vista, descontando o teclado. Campos com letra de 16 px e sem foco automático.
- **Toque:** botões e campos de 44 px (as amostras de cor têm 36 px); botão ± para saldo negativo; "Toque" no lugar de "Clique".
- **Gráficos:** eixos e rótulos compactos. Tocar numa economia abre a composição, o que antes não funcionava.
- Conferido no Edge em modo de toque, a 360, 390 e 768 px, sem rolagem horizontal. No desktop, as telas continuam iguais a 944 e 1280 px.
- Aprovado pelo usuário em 27/12/2026.

## 5. Login e sincronização na web — concluído, falta testar com a conta real
- **Regra única:** o envio, a recuperação e o aviso de conflito são o mesmo código no desktop e na web (`src/core/google/sincronizacao.ts`).
- **Contas:** um banco por conta e um do visitante; os dados do visitante passam para a primeira conta que entrar.
- **Acesso ao Google:** dura cerca de 60 minutos e fica só em memória. Quando falta, a janela do Google abre ao sincronizar, e só a mesma conta é aceita.
- **Sem segredo na web:** as variáveis são `DESKTOP_*` e `WEB_*`, e só as `WEB_*` entram no build da web.
- **No celular:** topo da tela com a situação da sincronização e o botão de sincronizar ou entrar.
- **Aviso de alterações não sincronizadas** no topo, na barra lateral e ao sair da conta. A sincronização continua manual.
- Conferido no Edge com um Google simulado; a janela real do Google abre.
- **Falta:** login e sincronização com a conta real em `http://localhost:5173`. No celular, só depois da publicação, porque o Google exige HTTPS.

## 6. Cloudflare e domínio
- Transformar em PWA: manifesto, ícones e service worker para uso offline, com aviso de versão nova.
- Criar o projeto no Pages ligado ao GitHub: build `pnpm build:web`, saída `dist-web`, `main` em produção, com `WEB_GOOGLE_CLIENT_ID` nas variáveis de build.
- Impedir que o build do Cloudflare baixe o Electron: o `postinstall` atual sempre executa `install-electron`.
- Definir em `_headers` a CSP (WebAssembly e Google) e o cache. A CSP do protótipo já funcionou e serve de base.
- Adicionar `financeiro.raphaelr.dev` em Pages → Custom domains e **só depois** criar o CNAME `financeiro` → `<projeto>.pages.dev`.
- **O CNAME é criado na Netlify** (Domains → raphaelr.dev → DNS records), que controla o DNS do domínio. Um registro na Hostinger não teria efeito. Não trocar os nameservers, para não derrubar o site atual.
- No Google Cloud, autorizar a origem `https://financeiro.raphaelr.dev` e conferir o domínio na tela de consentimento.

## 7. Validação e entrega
- Desktop: testes, typecheck, instalador, dados existentes, backup, Excel e Drive.
- Web: Chrome, Edge, Firefox e Safari/iPhone; offline, duas abas e sincronização nos dois sentidos com o desktop.
- Celular: todas as telas e diálogos em 360, 390, 768 e 1280 px, sem rolagem horizontal, e em um iPhone e um Android reais.
- Atualizar o README e o BACKUP.md com a versão publicada.
- Entregar em PRs separados: protótipo e núcleo, telas no navegador, celular, Google e publicação. Voltar uma versão = reverter o deploy no Pages.

## Preciso de você
- **Agora:** testar o login e a sincronização com a conta real e autorizar o início da etapa 6.
- **Na publicação:** ligar o Cloudflare ao GitHub, criar o CNAME na Netlify e autorizar a origem de produção no Google.
