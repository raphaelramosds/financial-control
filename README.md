# Controle Financeiro

App desktop (Electron + SQLite) para controle financeiro pessoal: orçamento mensal (contas fixas, receitas, transporte, caixinhas), saldos bancários mensais e dashboard. Plano completo em [PLANO_IMPLEMENTACAO.md](PLANO_IMPLEMENTACAO.md).

## Requisitos
- Node.js ≥ 22.12
- pnpm (versão fixada em `packageManager`)

## Comandos
| Comando | O que faz |
|---|---|
| `pnpm install` | Instala dependências e baixa o binário do Electron |
| `pnpm dev` | Abre o app em modo desenvolvimento (HMR) |
| `pnpm test` | Testes das regras de cálculo e dos repositórios (SQLite em memória) |
| `pnpm typecheck` | Checagem de tipos (main/preload e renderer) |
| `pnpm build` | Build de produção em `out/` |
| `pnpm dist` | Gera o instalador Windows em `dist/` |
| `pnpm db:generate --name <nome>` | Gera uma nova migração a partir de `src/main/db/schema.ts` |