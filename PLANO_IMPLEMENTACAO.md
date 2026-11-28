# Plano de Implementação — Controle Financeiro Desktop (Electron + SQLite)

## 1. Visão geral

Aplicativo desktop offline para controle financeiro pessoal, organizado em três módulos:

| Módulo | Função |
|---|---|
| **Dashboard** | Indicadores (salário líquido, meta da reserva de emergência, evolução e saldo bancário atual) e gráficos do orçamento, dos gastos com transporte e das caixinhas |
| **Orçamento mensal** | Cadastro de contas fixas, receitas fixas, gastos mensais com aplicativos de transporte e aportes mensais em caixinhas, com cálculo de quanto sobra no mês |
| **Contas bancárias** | Registro do saldo de fechamento mensal de cada banco, saldo atual e evolução mês a mês |

### Regras de negócio
- **Salário líquido** = Σ de todas as receitas fixas − Σ de todas as contas fixas.
- **Meta da reserva de emergência** = multiplicador configurável (padrão 6) × Σ de todas as contas fixas.
- **Evolução do saldo bancário** = saldo total do mês mais recente − saldo total do mês anterior.
- **Quanto sobra** = Σ receitas fixas − Σ aportes nas caixinhas.
- **Caixinha "Fatura cartão"** (calculada) = Σ contas fixas da categoria *Assinatura* + maior gasto mensal com transporte + valor de "Diversão".
- **Caixinha "Contas à vista"** (calculada) = Σ contas fixas da categoria *À vista* vinculadas a essa caixinha.
- Totais são sempre calculados pelo app, nunca digitados.

---

## 2. Stack

| Camada | Escolha | Por quê |
|---|---|---|
| Shell desktop | **Electron** (última estável) | Requisito |
| Gerenciador de pacotes | **pnpm** (versão fixada em `packageManager` no `package.json`) | Instalação rápida e lockfile determinístico; `pnpm-workspace.yaml` com `nodeLinker: hoisted` (exigido pelo electron-builder para empacotar dependências) e `allowBuilds` liberando os scripts de instalação de `electron`, `better-sqlite3`, `esbuild` e `electron-winstaller` |
| Build/dev | **electron-vite** + **Vite** | HMR no renderer, build separado de main/preload/renderer |
| Linguagem | **TypeScript** (strict) em todo o projeto | Tipos compartilhados entre main e renderer |
| UI | **React 19** + **Tailwind CSS 4** + componentes no estilo **shadcn/ui** (Radix Dialog, CVA) | Componentes acessíveis, escritos no próprio projeto |
| Gráficos | **Recharts** (ou ECharts se precisar de mais) | Barras e rosca do dashboard |
| Formulários | **react-hook-form** + **Zod** | Mesmo schema Zod valida no renderer e no main |
| Estado/dados | **TanStack Query** sobre IPC | Cache e invalidação após mutações |
| Roteamento | **React Router** (hash router) | Funciona com `file://` |
| Banco | **SQLite** via **better-sqlite3** | Síncrono, rápido, roda só no processo main |
| ORM/migrações | **Drizzle ORM** + **drizzle-kit** | Schema tipado, migrações versionadas aplicadas no startup |
| Datas / dinheiro | **date-fns** (locale pt-BR) · valores em **centavos inteiros** · `Intl.NumberFormat('pt-BR', {currency:'BRL'})` | Evita erro de ponto flutuante |
| Relatórios PDF | **`webContents.printToPDF`** (nativo do Electron) | Renderiza o relatório como página React/HTML numa janela oculta e gera o PDF, sem dependência extra; os gráficos Recharts (SVG) saem vetoriais |
| Empacotamento | **electron-builder** (NSIS para Windows), `npmRebuild: false` | O better-sqlite3 13 traz binários N-API prontos que servem para Node e Electron, então não há recompilação nativa (nem Visual Studio) |
| Testes | **Vitest** (regras de cálculo e repositórios com SQLite em memória) · **Playwright** (E2E Electron) | |
| Qualidade | ESLint + Prettier + Husky | |

### Arquitetura
```
src/
  main/            # processo principal
    db/            # conexão, schema Drizzle, migrações, seed
    repositories/  # acesso a dados por entidade
    services/      # regras de negócio (cálculos)
    ipc/           # handlers ipcMain.handle('contasFixas:list', ...)
  preload/         # contextBridge expõe API tipada (window.api)
  shared/          # tipos, schemas Zod, constantes (usados por main e renderer)
  renderer/        # React: pages/, components/, hooks/ (useQuery sobre window.api)
```
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; o renderer nunca acessa SQLite direto.
- Banco em `app.getPath('userData')/financeiro.db`, WAL ligado, backup automático diário (cópia com `db.backup()`) com retenção de N arquivos.
- Todos os cálculos ficam em `services/` como funções puras → testáveis e reaproveitadas pelo dashboard.

---

## 3. Modelo de dados (SQLite)

Valores monetários em `INTEGER` (centavos); meses como `TEXT 'YYYY-MM'`; datas `TEXT 'YYYY-MM-DD'`.

```sql
banco            (id, nome, ativo)
categoria        (id, nome, tipo)                 -- 'Assinatura', 'A vista', ...
conta_fixa       (id, descricao, categoria_id, valor, caixinha_destino_id NULL)
receita_fixa     (id, descricao, valor)
transporte_mes   (id, mes, app TEXT, valor)       -- app: 'Uber' | '99' | outro; UNIQUE(mes, app)
caixinha         (id, banco_id, nome, percentual_cdi, observacoes,
                  tipo_valor TEXT,                -- 'fixo' | 'calculado'
                  regra_calculo TEXT NULL,        -- 'fatura_cartao' | 'contas_a_vista'
                  valor_fixo NULL)
config           (chave PK, valor JSON)           -- diversao, multiplicadorReserva (6), notas, observacaoDashboard, pastaBackup
saldo_bancario   (id, banco_id, mes, saldo)       -- UNIQUE(banco_id, mes)
```
Orçamento (contas fixas, receitas fixas, caixinhas) guarda **só o estado atual**, sem histórico por mês: o usuário atualiza os valores manualmente quando mudarem.

---

## 4. Features (por módulo)

### 4.1 Dashboard
- Cards: **Salário líquido**, **Meta da reserva de emergência** (multiplicador configurável), **Evolução do saldo bancário** (com seta ↑/↓ e %), **Saldo total atual**.
  - Salário líquido = Σ de **todas** as receitas fixas − Σ de **todas** as contas fixas cadastradas.
  - Meta da reserva = multiplicador × Σ de **todas** as contas fixas.
- Saldo atual por banco (lista).
- Gráficos:
  1. Gastos com aplicativos de transporte por mês (barras empilhadas por aplicativo).
  2. Contas fixas × Receitas fixas no mês (barras).
  3. Detalhamento das receitas fixas (rosca).
  4. Detalhamento das contas fixas (rosca).
  5. Quanto guardar em cada caixinha por mês (barras).
  6. Evolução do saldo total por mês (linha).
- Bloco de observação editável (ex.: prioridade de alocação das sobras: Emergência → Aposentadoria).

### 4.2 Orçamento mensal
- CRUD de contas fixas, com categoria (*Assinatura*, *À vista*, ...). **Todas as contas cadastradas entram no total.**
- CRUD de receitas fixas. **Todas as receitas cadastradas entram no total.**
- Transporte: grade mês × aplicativo com total automático.
- Caixinhas: CRUD (banco, nome, %CDI, observações) com valor **fixo** ou **calculado**:
  - **Fatura cartão** = Σ contas fixas categoria *Assinatura* + **maior** gasto mensal com transporte + Diversão (regra isolada numa função em `services/` para ser fácil trocar).
  - **Contas à vista** = Σ contas fixas *À vista* vinculadas a essa caixinha.
- Campo "Diversão" e cálculo **"Quanto sobra?"** (receitas − Σ aportes), em destaque e vermelho se negativo.
- Notas livres (texto/markdown).
- O orçamento guarda **só o estado atual**, sem histórico por mês: quando um valor muda, o usuário edita o registro e todos os cálculos passam a usar o valor novo.

### 4.3 Contas bancárias
- CRUD de bancos.
- Lançamento do saldo de fechamento por banco/mês (grade editável banco × mês, adicionar mês com um clique).
- Saldo atual por banco (mês mais recente), total e evolução mês a mês.

### 4.4 Exportação / backup
- Os dados são lançados manualmente no app.
- Exportar relatórios em **PDF** (saldos bancários, resumo do orçamento/dashboard), com layout próprio para impressão (A4, cabeçalho com período e data de geração) e diálogo "Salvar como".
- Backup/restauração manual do arquivo `.db` + backup automático.

### 4.5 Configurações
- Multiplicador da reserva (6), valor de diversão, pasta de backup.
- Interface somente com **tema claro** (sem tema escuro nem alternância de tema).

---

## 5. Critérios de aceite
- Testes unitários cobrem todas as regras de negócio da seção 1 (Salário líquido, Meta da reserva, Evolução do saldo, caixinhas calculadas e "Quanto sobra?") com valores de exemplo e resultados esperados conhecidos.
- Nenhum valor monetário em ponto flutuante no banco.
- App funciona offline, com o banco num arquivo local que dá para copiar.
