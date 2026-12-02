# AGENTS.md — Documento de Autoridade do FinTrack (FinPro)

Este é o único documento de autoridade do repositório para humanos e assistentes de código.

## Stack e Arquitetura

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 ([src/App.tsx](src/App.tsx), [vite.config.ts](vite.config.ts)).
- **Backend:** Express 4 em [server.ts](server.ts).
- **Banco de dados:** Neon Postgres via `pg` ([db.ts](db.ts)) com migrations SQL por carimbo de tempo em [migrations/](migrations/20261126143000_initial_schema.sql).
- **Armazenamento de objetos:** Neon Object Storage (compatível com S3) via `@aws-sdk/client-s3` em [storage.ts](storage.ts).
- **Segurança de autenticação:** Limitador de tentativas por identificador + IP/64 em [rateLimit.ts](rateLimit.ts).

*(As versões exatas das dependências moram em [package.json](package.json).)*

## Comandos Principais

```powershell
npm install       # instala dependências
npm run dev       # inicia Express + Vite em http://localhost:3000
npm run check     # executa lint, testes unitários, cercas e build de produção
```

## Convenções e Como São Cobradas

1. **Um caminho único de schema:** Toda alteração de tabela nasce como migration `.sql` em `migrations/` com prefixo `YYYYMMDDHHMMSS_`. Cobrado por [fences/migrations-are-timestamped-and-unique.test.ts](fences/migrations-are-timestamped-and-unique.test.ts).
2. **Testes determinísticos:** Nenhum teste unitário usa `new Date()` sem timestamp explícito; temporizadores usam relógio injetável. Cobrado por [fences/tests-no-real-clock.test.ts](fences/tests-no-real-clock.test.ts) e [rateLimit.test.ts](rateLimit.test.ts).
3. **Zero segredos rastreados:** Chaves reais (`nak_live_`, `nsk_live_`, `npg_`, URLs com senha) ficam apenas em `.env` (ignorado pelo Git). Cobrado por [fences/no-secrets-in-tracked-files.test.ts](fences/no-secrets-in-tracked-files.test.ts).
4. **Links de documentação válidos:** Todo link relativo em `.md` aponta para arquivo existente. Cobrado por [fences/docs-point-to-existing-files.test.ts](fences/docs-point-to-existing-files.test.ts).
5. **Cercas governadas:** Toda cerca em `fences/` declara `@owner`, `@reason` e `@review-date`. Cobrado por [fences/fences-have-owner-and-review-date.test.ts](fences/fences-have-owner-and-review-date.test.ts).
6. **Limites de autenticação:** Toda rota autenticada valida o token no servidor (`requireAuth`), e a troca de senha revoga as demais sessões. Cobrado na revisão de [server.ts](server.ts).
7. **Varredura global em alterações de regras, preços e planos:** Sempre que alterar limites, preços ou textos de planos/regras de negócio, executar busca global (`Select-String` / `rg`) em todo `src/`, `apiApp.ts` e `migrations/` para garantir zero ocorrências antigas antes de concluir.
8. **Ícones exclusivamente em SVG:** Todos os ícones de UI em todo o sistema devem ser estritamente vetoriais em SVG (via `AppIcon` / `lucide-react` ou `<svg>` inline). Nunca usar imagens rasterizadas (PNG/JPG), fontes de ícones externas ou emojis como ícones de interface.
9. **Atualização contínua do Manual do Cliente:** Sempre que houver qualquer atualização de funcionalidades, regras de negócio, preços, planos ou interface no sistema, atualizar o [ManualScreen.tsx](src/components/ManualScreen.tsx) na mesma entrega para manter o guia 100% fiel ao app.
10. **Modais claros, sem fecho acidental e com controlos desbloqueados:** Todo modal segue a paleta clara semântica (`bg-surface-container-lowest` / `bg-surface-container-low`), fecha apenas pelos botões `Cancelar` ou `X` (nunca ao clicar fora no backdrop), não usa `shadow-[0_0_0_9999px_...]` que vaze sobre cabeçalho/rodapé e nunca bloqueia botões de interação em `useEffect` por causa de estado `naturalSize` de imagens locais (`data:` URL) — verificar sempre `img.complete && img.naturalWidth > 0` e manter fallback de dimensões.
11. **Contraste sólido no chrome mobile e linguagem livre de ambiguidade:** `Header` e `BottomNav` em mobile usam fundo sólido (`bg-surface-container-lowest`) com borda (`border-surface-container`) em vez de `bg-surface/90` translúcido. Rótulos de ciclo orçamental não devem usar termos como `Ativo` ou `Ciclo Mensal` em verde para não se confundirem com planos pagos.
12. **Contrato exato Frontend ↔ Backend e chaves de `AppIcon`:** Ao criar ou alterar rotas em [apiApp.ts](apiApp.ts) ou chamadas em [src/services/api.ts](src/services/api.ts), confirmar sempre correspondência exata de caminho (`/api/...`), método HTTP, chaves do `body` e propriedades do JSON devolvido. Sempre que usar `<AppIcon name="..." />` ou props `icon: '...'`, confirmar que o nome existe no `ICON_MAP` de [AppIcon.tsx](src/components/AppIcon.tsx).

## Antipadrões Registrados

- **Mudar schema direto no código sem migration:** Diverge bancos existentes do código novo (origem: Lição A1/A2 da Fábrica).
- **Rate limit por e-mail sem IP ou por IPv6 completo:** Permite bloquear terceiros ou contornar o limite girando hosts num `/64` (origem: Lição K27 da Fábrica).
- **Testes com `new Date()` solto:** Quebram conforme o relógio/fuso da máquina (origem: Lição D1 da Fábrica).
- **Atualizar textos de planos apenas num ecrã:** Deixa mensagens contraditórias noutras áreas como Perfil ou Admin (ex.: `25 transações/mês` vs `teste único de 7 dias`).
- **Resetar `naturalSize` para `null` em `useEffect` de `data:` URLs ou bloquear botões com `!naturalSize`:** Em imagens locais (`FileReader`), o `onLoad` pode disparar antes do `useEffect`, congelando todos os botões e o arrasto do modal (origem: correção do `AvatarCropModal`).
- **Alterar `apiApp.ts` e `src/services/api.ts` sem conferir payload/rota lado a lado:** Gera erros silenciosos como `HTTP 404` ou `JSON.stringify(undefined)` ao descarregar/importar ficheiros (origem: correção de Backups).

## Definição de Pronto (Definition of Done)

### O que o CI reprova (`npm run check`)
- Erros de tipo (`npm run lint`).
- Falha em testes unitários (`npm run test`).
- Violação de qualquer cerca (`npm run fences`).
- Falha no build de produção (`npm run build`).

### O que o CI não vê (conferir na revisão)
- Fluxos de UI e responsividade mobile no navegador.
- Coerência de tokens semânticos em novos componentes (ver auditoria em [docs/fundacao/conformidade-2026-11-26.md](docs/fundacao/conformidade-2026-11-26.md)).
- Validação de credenciais reais em `.env` contra Neon Postgres e bucket S3.
