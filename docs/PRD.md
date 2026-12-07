# PRD — FinTrack (FinPro): Plataforma de Gestão Financeira Pessoal e Mobile Money

**Versão:** 1.0  
**Data:** 2026-12-02  
**Autoridade Técnica:** [AGENTS.md](../AGENTS.md)

---

## 1. Visão Geral do Produto

O **FinTrack (FinPro)** é uma aplicação web progressiva (PWA) e mobile (via Capacitor) desenhada especificamente para a realidade financeira de Moçambique, unindo controlo de receitas e despesas, orçamentos por categoria, metas de poupança, relatórios exportáveis (CSV/PDF) e **sincronização automática por SMS de carteiras móveis (M-Pesa, e-Mola e mKesh)**.

### 1.1 Problema
Utilizadores individuais e pequenos empreendedores enfrentam dificuldades para consolidar movimentos espalhados entre numerário, contas bancárias e carteiras móveis (M-Pesa / e-Mola), além de não terem visibilidade clara entre valores já liquidados e compromissos pendentes (*A Receber / A Pagar*).

### 1.2 Proposta de Valor
- **Saldo Disponível Real:** separa estritamente transações `Concluídas` (Recebidas/Pagas) de lançamentos `Pendentes`, evitando falsos saldos.
- **Parser de SMS Moçambicano:** lê e extrai automaticamente valor, taxas, referência/ID (incluindo formatos `PP` do e-Mola e Credelec) e saldo restante diretamente de mensagens M-Pesa e e-Mola.
- **Multidispositivo & Offline-Ready:** interface responsiva (Desktop com `Sidebar` e Mobile com `Header` + `BottomNav` animado) + suporte PWA instalável.

---

## 2. Públicos-Alvo e Personas

1. **Utilizador Pessoal (Moçambique):** assalariado, estudante ou freelancer que usa M-Pesa/e-Mola diariamente e precisa controlar gastos por categoria, metas e alertas de saldo.
2. **Empreendedor / Conta Pro:** utilizador avançado que necessita de lançamentos ilimitados, multimoeda (`MZN` e `USD`), backups na nuvem/JSON e suporte prioritário.
3. **Administrador SaaS (`/admin`):** gestor da plataforma que aprova pagamentos de subscrições (M-Pesa/e-Mola/Transferência), gere planos, publica comunicados globais e acompanha tickets de suporte.

---

## 3. Modelo de Negócio e Planos (SaaS)

Definido em [src/utils/finance.ts](../src/utils/finance.ts) (`SAAS_PLAN_LIMITS`) e nas migrations em [migrations/](../migrations/20261202112500_update_pro_annual_10_off.sql):

| Recurso | Teste Grátis (`free` — 7 dias) | FinPro Pessoal (`pro`) |
| :--- | :---: | :---: |
| **Preço Mensal** | 0 MT (teste único de 7 dias) | **199 MT/mês** |
| **Preço Anual** | — | **2.149 MT/ano** (10% desconto) |
| **Transações / mês** | Até **25** | Ilimitadas |
| **Orçamentos por categoria** | Até **3** | Ilimitados |
| **Metas financeiras** | Até **2** | Ilimitadas |
| **Exportação CSV & PDF** | Incluído | Incluído |
| **Multimoeda (MZN / USD)** | Apenas MZN | **MZN e USD** |
| **Backups na Nuvem & JSON** | Não incluído | **Incluído** |
| **Suporte Prioritário** | Padrão | **Prioritário** |

### Fluxo de Subscrição e Aprovação
1. Novo utilizador inicia com **teste gratuito de 7 dias** (`trial_ends_at`).
2. Ao escolher o plano `pro`, seleciona ciclo (Mensal `199 MT` / Anual `2.149 MT`) e pode pagar diretamente via **EscalePay** (checkouts `1678466` e `2239201`).
3. **Ativação Automática via Webhook (`POST /api/webhooks/escalepay`):** validado por `X-Webhook-Secret`, o webhook ativa imediatamente `plan = 'pro'`, `status = 'active'` (30 dias no mensal, 365 dias no anual) sem intervenção manual do administrador — mantendo também o fluxo manual no `/admin` como alternativa.
4. `getEffectivePlan()` garante no cliente e no servidor que utilizadores expirados ou pendentes não recebem privilégios pagos.

---

## 4. Requisitos Funcionais por Ecrã

### 4.1 Página Pública & Autenticação ([LandingPage.tsx](../src/components/LandingPage.tsx), [LoginScreen.tsx](../src/components/LoginScreen.tsx))
- **Landing Page (`/`):** Hero com pré-visualização da app, barra de métricas, vitrina interativa de 6 ecrãs (`#demonstracao`) com capturas reais de `public/manual/`, comparação de planos dinâmicos vindos da API e FAQ.
- **Autenticação (`/login`):** registo e login por telefone moçambicano (`+258`) ou e-mail, com proteção contra força bruta ([rateLimit.ts](../rateLimit.ts) por identificador + IP `/64`).

### 4.2 Painel Geral ([DashboardScreen.tsx](../src/components/DashboardScreen.tsx))
- **Saldo Disponível & Limite Seguro Diário:** soma de entradas concluídas menos saídas concluídas; valores pendentes aparecem como subtotais informativos (*A receber / A pagar*) e alimentam o indicador *"Pode gastar hoje"* (`(Saldo Disponível − Pendentes do Mês) ÷ Dias restantes`).
- **Próximos Vencimentos:** agenda rápida das contas pendentes com liquidação em 1 toque e agendamento automático do próximo ciclo para lançamentos recorrentes.
- **Modo Privacidade:** botão para ocultar/mostrar valores monetários.
- **Carteiras Móveis:** cartão lado a lado (desktop) com saldos de M-Pesa, e-Mola e mKesh e acesso direto ao modal `Sincronizar SMS`.
- **Ações Rápidas & Gráficos:** botões `+ Receita`, `- Despesa`, `Definir Meta`, `Extrato CSV`; gráfico de Fluxo de Caixa (6 meses) e Despesas por Categoria.
- **Últimas Transações:** lista resumida com acesso rápido ao extrato completo.

### 4.3 Extrato & Transações ([TransactionsScreen.tsx](../src/components/TransactionsScreen.tsx), [TransactionModal.tsx](../src/components/TransactionModal.tsx))
- Criação/edição de receitas, despesas e **transferências entre contas** (`Origem → Destino` + taxa opcional, sem distorcer receitas/despesas nos relatórios e com atualização automática de carteiras móveis) com modelos rápidos.
- **Categorias Dinâmicas:** utilizador pode selecionar categorias padrão ou criar categorias personalizadas (`+ Nova`) persistidas no seu workspace ([20261202122500_workspace_custom_categories.sql](../migrations/20261202122500_workspace_custom_categories.sql)).
- **Estado Concluído vs Pendente:** alternância direta no cartão; apenas `Concluído` afeta o `Saldo Disponível` e o progresso dos orçamentos.
- Filtros por Dia, Mês, Ano, Tipo/Estado, Categoria, Conta e pesquisa textual.

### 4.4 Sincronização SMS M-Pesa / e-Mola ([WalletSyncModal.tsx](../src/components/WalletSyncModal.tsx))
- Colagem de uma ou várias SMS em lote ([mobileMoneyParser.ts](../src/utils/mobileMoneyParser.ts)).
- Extração automática de operadora, tipo (entrada/saída), valor, taxa, referência e saldo atualizado da carteira.

### 4.5 Orçamentos, Metas & Dívidas ([BudgetsScreen.tsx](../src/components/BudgetsScreen.tsx))
- Cabeçalho claro (`Orçamentos do Mês` + período e mês/ano), filtro de período, barras de progresso semânticas (`< 80%` verde, `80%–99%` amarelo, `≥ 100%` vermelho).
- Metas financeiras com botão de **Aporte** (`+`) e confirmação.
- **Dívidas & Empréstimos ("Quem me deve / A quem devo"):** controlo persistido na nuvem ([20261204143500_workspace_debts.sql](../migrations/20261204143500_workspace_debts.sql)) com amortizações parciais ou totais opcionais no `Saldo Disponível`.

### 4.6 Relatórios & Exportação ([ReportsScreen.tsx](../src/components/ReportsScreen.tsx))
- Resumo comparativo mensal, distribuição por categoria e exportação estilizada em **CSV** e **PDF** (`jspdf` + `jspdf-autotable`).

### 4.7 Central de Alertas & Comunicados ([Overlays.tsx](../src/components/Overlays.tsx), [AnnouncementBanner.tsx](../src/components/AnnouncementBanner.tsx), [TrialCountdownBanner.tsx](../src/components/TrialCountdownBanner.tsx))
- Limites configuráveis para alerta preventivo (saldo baixo) e alerta crítico (saldo negativo).
- Botão para **Limpar alertas** e banner dispensável de teste grátis (`X`) + comunicados oficiais globais.

### 4.8 Perfil, Backups & Zerar Dados ([ProfileScreen.tsx](../src/components/ProfileScreen.tsx), [AvatarCropModal.tsx](../src/components/AvatarCropModal.tsx))
- **Foto de Perfil estilo WhatsApp:** recorte circular com arrasto livre e controlo de zoom (`60%` a `300%`) via botões `+` / `-`, barra deslizante e roda do rato.
- **Segurança:** alteração de senha (revoga outras sessões ativas).
- **Backups (Pro):** criar snapshot na nuvem, exportar ficheiro `.json` e restaurar workspace a partir de snapshot ou ficheiro ([20261202140000_workspace_backups.sql](../migrations/20261202140000_workspace_backups.sql)).
- **Zerar Dados (Grátis & Pro):** limpa transações, orçamentos, metas e carteiras mediante confirmação obrigatória com a senha atual.

### 4.9 Manual do Cliente ([ManualScreen.tsx](../src/components/ManualScreen.tsx))
- Guia interativo pesquisável com instruções passo a passo de cada ecrã e capturas atualizadas em `public/manual/`.

### 4.10 Painel Administrativo SaaS ([AdminScreen.tsx](../src/components/AdminScreen.tsx))
- Métricas de utilizadores, receitas e distribuição de planos.
- Aprovação/rejeição de pagamentos, alteração manual de planos, gestão CRUD de planos públicos, comunicados globais e atendimento de tickets de suporte.

---

## 5. Arquitetura Técnica e Segurança

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 ([src/App.tsx](../src/App.tsx)).
- **Backend:** Express 4 ([server.ts](../server.ts) e [apiApp.ts](../apiApp.ts)).
- **Base de Dados:** Neon Postgres via `pg` ([db.ts](../db.ts)), com migrations versionadas em `migrations/`.
- **Object Storage:** Neon Object Storage compatível com S3 (`@aws-sdk/client-s3` em [storage.ts](../storage.ts)).
- **Isolamento & Segurança:**
  - Todas as rotas autenticadas validam o token no servidor (`requireAuth`) e derivam o `userId` exclusivamente da sessão.
  - Headers `Cache-Control: no-store` nas rotas de API ([fences/user-isolation-routes.test.ts](../fences/user-isolation-routes.test.ts)).
  - Senhas com hash `scrypt` irreversível.
  - Zero segredos rastreados ([fences/no-secrets-in-tracked-files.test.ts](../fences/no-secrets-in-tracked-files.test.ts)).

---

## 6. Padrões de UX/UI Obrigatórios

1. **Tema Claro Consistente:** todos os ecrãs e modais usam tokens semânticos claros (`bg-surface-container-lowest`, `bg-surface-container-low`, `border-surface-container`).
2. **Modais Seguros:** fecho exclusivo via `Cancelar` ou `X` (nunca ao clicar fora no backdrop).
3. **Chrome Mobile Sólido:** `Header` e `BottomNav` usam fundo sólido (`bg-surface-container-lowest`) com borda; o `BottomNav` inclui a aba **Perfil** com a foto do utilizador e animações de transição entre abas.
4. **Ícones Vetoriais:** 100% SVG via [AppIcon.tsx](../src/components/AppIcon.tsx) (`lucide-react`).

---

## 7. Critérios de Aceitação & Qualidade (CI)

Todo commit deve passar em `npm run check`:
- `npm run lint`: validação de tipos TypeScript.
- `npm run test`: testes unitários determinísticos (`finance.test.ts`, `mobileMoneyParser.test.ts`, `rateLimit.test.ts`, `router.test.ts`).
- `npm run fences`: 6 cercas de governança (migrations, relógio determinístico, zero segredos, links válidos em `.md`, metadados das cercas, isolamento de rotas).
- `npm run build`: build de produção Vite + servidor.
