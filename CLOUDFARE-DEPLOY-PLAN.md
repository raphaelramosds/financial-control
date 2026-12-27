# Plano: versão web no Cloudflare, mantendo o desktop

**Resultado:** PWA em `https://financeiro.raphaelr.dev`, sem servidor. O app Electron continua funcionando, com a mesma interface e o mesmo formato `.db`.

**Situação em 27/12/2026:** etapas 1 e 2 com commit na branch `web-prototipo`; etapa 3 pronta, ainda sem commit. Próxima: etapa 4.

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

## 4. Uso no celular (360–430 px de largura)
**Hoje não é utilizável:** a barra lateral fixa e as margens deixam cerca de 71 px de conteúdo numa tela de 375 px.
- **Navegação:** abaixo de 768 px, barra inferior (Dashboard, Orçamento, Contas, Configurações) e cabeçalho compacto com sincronização e login. Respeitar as áreas seguras do iPhone.
- **Páginas:** margens menores; título, filtro De/Até e "Exportar planilha" empilhados.
- **Tabelas:** contas fixas e economias viram listas de cartões; receitas continuam como tabela.
- **Formulários:** uma coluna, em tela cheia, com rodapé fixo; testar com o teclado aberto.
- **Campos:** fonte de 16 px, para o iPhone não dar zoom; sem foco automático no toque.
- **Saldo negativo:** botão ±, pois o teclado numérico do iPhone não tem "-".
- **Toque:** áreas de pelo menos 44 px; "Toque" no lugar de "Clique"; mostrar na tela o que só aparece ao passar o mouse.
- **Gráficos:** eixos menores, rótulos espaçados e detalhes por toque sem conflitar com o balão.
- **Calendário:** 2 colunas nas telas estreitas.
- A partir de 960 px, o mínimo da janela, o desktop não muda.

## 5. Login e sincronização na web
- Cliente OAuth "Aplicativo da Web" **já criado** no mesmo projeto do desktop, e `http://localhost:5173` já aceito.
- Separar de `integracao.ts` a parte de arquivos, para a web usar a mesma regra de conflito.
- Um banco por conta, mais o do visitante, como no desktop.
- Usar o Google Identity Services: acesso de 60 minutos, só em memória e renovado por clique. O build leva só o ID, **nunca o segredo**.
- Avisar quando houver alterações ainda não sincronizadas. A sincronização continua manual, e nada financeiro fica no Cloudflare.

## 6. Cloudflare e domínio
- Transformar em PWA: manifesto, ícones e service worker para uso offline, com aviso de versão nova.
- Criar o projeto no Pages ligado ao GitHub: build `pnpm build:web`, saída `dist-web`, `main` em produção, com `VITE_GOOGLE_CLIENT_ID` nas variáveis de build.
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
- **Agora:** testar as telas em `pnpm dev:web` e autorizar o commit da etapa 3 e o início da etapa 4.
- **Na publicação:** ligar o Cloudflare ao GitHub, criar o CNAME na Netlify e autorizar a origem de produção no Google.
