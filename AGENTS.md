# AGENTS.md — Documento de Autoridade do FinTrack (FinPro)

> **Propósito:** Este é o único documento de autoridade do repositório para humanos e assistentes de código. Tudo o que está abaixo define a arquitetura, as regras obrigatórias e as lições aprendidas para evitar regressões.

---

## 1. Stack e Arquitetura

> Visão rápida de onde mora cada camada do sistema (versões exatas em [package.json](package.json)).

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 ([src/App.tsx](src/App.tsx), [vite.config.ts](vite.config.ts)).
- **Backend / API:** Express 4 ([server.ts](server.ts) e [apiApp.ts](apiApp.ts)).
- **Banco de Dados:** Neon Postgres via `pg` ([db.ts](db.ts)) com migrations SQL versionadas em [migrations/](migrations/20261126143000_initial_schema.sql).
- **Armazenamento de Objetos:** Neon Object Storage (compatível com S3) via `@aws-sdk/client-s3` em [storage.ts](storage.ts).
- **Segurança de Autenticação:** Limitador de tentativas por identificador + IP `/64` em [rateLimit.ts](rateLimit.ts).
- **Documentação de Produto:** [docs/PRD.md](docs/PRD.md).

---

## 2. Comandos Principais

```powershell
npm install       # instala dependências do projeto
npm run dev       # inicia Express + Vite em http://localhost:3000
npm run check     # executa lint (TypeScript), testes unitários, cercas e build de produção
```

> **Nota para Windows com memória virtual limitada:** Caso `git push` falhe ao compactar objetos, utilize `git -c pack.threads=1 -c pack.windowMemory=128m push origin main`.

---

## 3. Convenções Obrigatórias e Como São Cobradas

### 3.1 Banco de Dados, Segurança & Contratos de API
> Regras que protegem integridade de dados, autenticação e comunicação entre Frontend e Backend.

1. **Um caminho único de schema:** Toda alteração de tabela nasce como migration `.sql` em `migrations/` com prefixo `YYYYMMDDHHMMSS_`.  
   *Cobrado por:* [fences/migrations-are-timestamped-and-unique.test.ts](fences/migrations-are-timestamped-and-unique.test.ts).
2. **Zero segredos rastreados:** Chaves reais (`nak_live_`, `nsk_live_`, `npg_`, URLs com senha) ficam apenas em `.env` (ignorado pelo Git).  
   *Cobrado por:* [fences/no-secrets-in-tracked-files.test.ts](fences/no-secrets-in-tracked-files.test.ts).
3. **Limites de autenticação:** Toda rota autenticada valida o token no servidor (`requireAuth`), deriva o `userId` da sessão, e a troca de senha revoga as demais sessões.  
   *Cobrado por:* revisão de [server.ts](server.ts) e [fences/user-isolation-routes.test.ts](fences/user-isolation-routes.test.ts).
4. **Contrato exato Frontend ↔ Backend:** Ao criar ou alterar rotas em [apiApp.ts](apiApp.ts) ou chamadas em [src/services/api.ts](src/services/api.ts), confirmar sempre correspondência exata de caminho (`/api/...`), método HTTP, chaves do `body` e propriedades do JSON devolvido (ex.: evitar `HTTP 404` ou `undefined`).

---

### 3.2 Regras de Negócio (Planos, Saldo & Consistência)
> Regras que garantem que valores financeiros e privilégios pagos nunca sejam distorcidos.

5. **Separação estrita de pendentes no Saldo Disponível:** Transações com `status === 'pending'` nunca entram no `Saldo Disponível` (`netBalance`), nos totais concluídos do Painel nem nos gastos de orçamento; aparecem apenas como subtotais informativos (*A receber / A pagar*).
6. **Autoridade do servidor em planos e teste de 7 dias:** A expiração do teste gratuito e a ativação de planos (`getEffectivePlan`) dependem exclusivamente do relógio do servidor (`NOW()`) e de `status === 'active'`; `pending_plan` ou `trial_ends_at` expirado mantêm limites do plano `free`.
7. **Varredura global em alterações de regras, preços e planos:** Sempre que alterar limites, preços ou textos de planos/regras de negócio, executar busca global (`Select-String` / `rg`) em todo `src/`, `apiApp.ts` e `migrations/` para garantir zero ocorrências antigas antes de concluir.
8. **Atualização contínua do Manual do Cliente:** Sempre que houver atualização de funcionalidades, regras de negócio, preços, planos ou interface no sistema, atualizar o [ManualScreen.tsx](src/components/ManualScreen.tsx) na mesma entrega para manter o guia 100% fiel ao app.

---

### 3.3 Interface (UI/UX), Tema & React
> Regras visuais e técnicas para manter o app consistente em Desktop e Mobile, sem ecrãs brancos ou controlos bloqueados.

9. **Ordem estrita de Hooks React:** Todos os Hooks (`useState`, `useEffect`, `useCallback`, `useMemo`) ficam sempre no topo do componente antes de qualquer `return` condicional (evita ecrã branco por violação das regras de Hooks).
10. **Tema claro exclusivo (sem `dark:`):** Nunca usar classes utilitárias `dark:` do Tailwind, pois ativam estilos escuros quando o sistema operativo está em modo escuro e lavam os contrastes.
11. **Geometria `10px` e toasts legíveis:** Cartões, botões, inputs e modais usam `rounded-[10px]` (exceto avatares e badges circulares). Mensagens de toast/erro permitem quebra de linha em mobile (`break-words`) sem cortar texto.
12. **Ícones exclusivamente em SVG + conferência em `ICON_MAP`:** Todos os ícones de UI devem ser vetoriais em SVG via `AppIcon` / `lucide-react` ou `<svg>` inline (nunca rasterizados ou emojis). Sempre que usar `<AppIcon name="..." />` ou props `icon: '...'`, confirmar que o nome existe no `ICON_MAP` de [AppIcon.tsx](src/components/AppIcon.tsx).
13. **Modais claros, sem fecho acidental e com controlos desbloqueados:** Todo modal segue a paleta clara semântica (`bg-surface-container-lowest` / `bg-surface-container-low`), fecha apenas pelos botões `Cancelar` ou `X` (nunca ao clicar fora no backdrop), não usa `shadow-[0_0_0_9999px_...]` que vaze sobre cabeçalho/rodapé e nunca bloqueia botões de interação em `useEffect` por causa de estado `naturalSize` de imagens locais (`data:` URL) — verificar sempre `img.complete && img.naturalWidth > 0` e manter fallback de dimensões.
14. **Contraste sólido no chrome mobile e linguagem livre de ambiguidade:** `Header` e `BottomNav` em mobile usam fundo sólido (`bg-surface-container-lowest`) com borda (`border-surface-container`) em vez de `bg-surface/90` translúcido. Rótulos de ciclo orçamental não devem usar termos como `Ativo` ou `Ciclo Mensal` em verde para não se confundirem com planos pagos.
15. **Etiqueta `Novo` em funcionalidades recentes:** Sempre que for adicionada uma nova funcionalidade, aba ou ecrã visível ao utilizador, exibir a etiqueta discreta **`Novo`** nos respetivos pontos de entrada (ex.: `Sidebar`, `BottomNav`, atalhos do Painel Geral).

---

### 3.4 Testes, Documentação & Melhoria Contínua
> Regras que mantêm a suíte de testes confiável e o conhecimento vivo.

15. **Testes determinísticos:** Nenhum teste unitário usa `new Date()` sem timestamp explícito; temporizadores usam relógio injetável.  
    *Cobrado por:* [fences/tests-no-real-clock.test.ts](fences/tests-no-real-clock.test.ts) e [rateLimit.test.ts](rateLimit.test.ts).
16. **Links de documentação válidos e cercas governadas:** Todo link relativo em `.md` aponta para arquivo existente, e toda cerca em `fences/` declara `@owner`, `@reason` e `@review-date`.  
    *Cobrado por:* [fences/docs-point-to-existing-files.test.ts](fences/docs-point-to-existing-files.test.ts) e [fences/fences-have-owner-and-review-date.test.ts](fences/fences-have-owner-and-review-date.test.ts).
17. **Registo contínuo de correções validadas:** Sempre que um bug for corrigido e validado em funcionamento, registar a causa raiz e a regra preventiva ou antipadrão correspondente neste `AGENTS.md` para evitar regressões futuras.

---

## 4. Antipadrões Registrados (O Que Nunca Fazer)

> Lista viva de erros reais já ocorridos no projeto — consulte antes de implementar alterações semelhantes.

- **Mudar schema direto no código sem migration:** Diverge bancos existentes do código novo *(origem: Lição A1/A2 da Fábrica)*.
- **Rate limit por e-mail sem IP ou por IPv6 completo:** Permite bloquear terceiros ou contornar o limite girando hosts num `/64` *(origem: Lição K27 da Fábrica)*.
- **Testes com `new Date()` solto:** Quebram conforme o relógio ou fuso horário da máquina *(origem: Lição D1 da Fábrica)*.
- **Atualizar textos de planos apenas num ecrã:** Deixa mensagens contraditórias noutras áreas como Perfil ou Admin (ex.: `25 transações/mês` vs `teste único de 7 dias`).
- **Declarar Hooks React após um `if (...) return`:** Quebra a árvore de Hooks entre renders e provoca ecrã branco em produção *(origem: commit `35c9106`)*.
- **Usar classes `dark:` no Tailwind:** Ativa estilos escuros do SO sobre uma interface exclusivamente clara *(origem: commit `5af5465`)*.
- **Somar transações pendentes no saldo líquido ou conceder Pro em `pending_approval`:** Distorce o saldo real do utilizador e expõe recursos pagos antes da aprovação admin *(origem: commits `bd1e62b` e `6b46184`)*.
- **Resetar `naturalSize` para `null` em `useEffect` de `data:` URLs ou bloquear botões com `!naturalSize`:** Em imagens locais (`FileReader`), o `onLoad` pode disparar antes do `useEffect`, congelando todos os botões e o arrasto do modal *(origem: correção do `AvatarCropModal`)*.
- **Alterar `apiApp.ts` e `src/services/api.ts` sem conferir payload/rota lado a lado:** Gera erros silenciosos como `HTTP 404` ou `JSON.stringify(undefined)` ao descarregar/importar ficheiros *(origem: correção de Backups)*.
- **Contar dias de teste com `Math.ceil` sobre milissegundos:** Mantém "Restam 7 dias" durante as primeiras 24h e só desce depois; usar sempre `computeTrialDaysRemaining` ([src/utils/trial.ts](src/utils/trial.ts), sem dependências, partilhado por backend e frontend) *(origem: contador do teste de 7 dias)*.
- **Importar `src/utils/finance.ts` no backend:** Arrasta `jspdf` e `../data/seed` (sem extensão) para a função serverless; o backend só importa módulos sem dependências de UI, como `src/utils/trial.ts`.
- **PWA instalado com `start_url: "/"` sem redirecionamento:** Abre a página pública em vez do app; manter `start_url: "/app"` no [manifest](public/manifest.webmanifest) e a deteção `display-mode: standalone` em [App.tsx](src/App.tsx) para quem já instalou *(origem: abertura do app instalado)*.

---

## 5. Definição de Pronto (Definition of Done)

### O que o CI reprova (`npm run check`)
- Erros de tipo (`npm run lint`).
- Falha em testes unitários (`npm run test`).
- Violação de qualquer cerca (`npm run fences`).
- Falha no build de produção (`npm run build`).

### O que o CI não vê (conferir manualmente na revisão)
- Fluxos de UI e responsividade mobile no navegador.
- Coerência de tokens semânticos em novos componentes (ver auditoria em [docs/fundacao/conformidade-2026-11-26.md](docs/fundacao/conformidade-2026-11-26.md)).
- Validação de credenciais reais em `.env` contra Neon Postgres e bucket S3.
