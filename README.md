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
| `pnpm test` | Testes das regras de cálculo e dos repositórios (SQLite em memória) |
| `pnpm typecheck` | Checagem de tipos (main/preload e renderer) |
| `pnpm build` | Build de produção em `out/` |
| `pnpm dist` | Gera o instalador Windows em `dist/` |
| `pnpm db:generate --name <nome>` | Gera uma nova migração a partir de `src/main/db/schema.ts` |
| `pnpm demo` | Gera `resources/demo.db` com dados fictícios para demonstração (abra em **Configurações → Restaurar backup…**) |

## Backup e Recuperação
Os dados ficam em `%APPDATA%\Controle Financeiro\financeiro.db` (app instalado). O backup é manual, em **Configurações → Backup**. Detalhes de backup, restauração e migração para outro computador em [BACKUP.md](BACKUP.md).
