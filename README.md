# Controle Financeiro

App desktop (Electron + SQLite) para controle financeiro pessoal: orçamento mensal (contas fixas, receitas, transporte, caixinhas), saldos bancários mensais e dashboard. Plano completo em [PLANO.md](PLANO.md).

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
| `pnpm demo` | Gera `resources/demo.db` com dados fictícios para demonstração (abra em **Configurações → Restaurar backup…**) |

## Backup e Recuperação
Os dados ficam em `%APPDATA%\Controle Financeiro\financeiro.db` (app instalado). O backup é manual, em **Configurações → Backup**. Detalhes de backup, restauração e migração para outro computador em [BACKUP.md](BACKUP.md).
