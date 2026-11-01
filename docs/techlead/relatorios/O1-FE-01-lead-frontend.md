# Relatório O1-FE-01 — lead-frontend

STATUS: APROVADO_COM_RESSALVAS
Tarefa: O1-FE-01 (casca do app, landing, auth e PWA) | Lead: lead-frontend | Data: 2026-11-01 | Modo enxuto (D-A1) | Sem commits

## Delegações

| Sub | Frente | Rodada | Briefing | Resultado |
|---|---|---|---|---|
| frontend-ui | Tokens/fontes/tema, design system (24 componentes), landing, Termos/Privacidade, casca `(app)` com BottomNav/trilho, abas vazias, Perfil/Configurações, `/admin` protegido, 404/erro, camada de dados (Supabase SSR, DAL, ações de perfil e de sair, `errors.ts`, avatares) | 1 | `tarefas/O1-FE-01.1-frontend-ui.md` | CONCLUIDO_COM_RESSALVAS → aprovado (relatório `O1-FE-01.1-frontend-ui.md`) |
| frontend-performance-seo | `src/lib/security/headers.ts`, `src/proxy.ts` (nonce + sessão), `next.config.ts`, `CSP_MODE` no `env.ts`, manifest, `sw.js`, `/offline` autocontida, SEO público (metadata, robots, sitemap), Lighthouse, `docs/frontend/rotas.md` | 2 (paralelo) | `tarefas/O1-FE-01.2-frontend-performance-seo.md` | CONCLUIDO_COM_RESSALVAS → aprovado após correções do lead (relatório `O1-FE-01.2-…`) |
| frontend-cro-analytics | Auth (entrar, MFA, cadastrar com Termos + 18+, verificar, recuperar com aviso honesto, redefinir, callback), onboarding 6 passos, excluir conta com reautenticação, MFA TOTP do admin, conta banida, E2E `shell.spec.ts` | 2 (paralelo) | `tarefas/O1-FE-01.3-frontend-cro-analytics.md` | CONCLUIDO_COM_RESSALVAS → aprovado após correções do lead (relatório `O1-FE-01.3-…`) |

Sequência: rodada 1 (estrutura) → rodada 2 com as duas frentes em paralelo e escopos disjuntos (só o perf-seo rodava `build`; o cro usava `pnpm dev`).
Acréscimos do techlead durante a tarefa (O0-IN-02 e O0-DA-02) repassados nos briefings da rodada 2 e cumpridos: `CSP_MODE` no `env.ts` + teste,
placeholder VAPID trocado, aviso honesto na recuperação de senha, `pnpm verify` = 0, `CHAT_BANNED` removido, `ACCOUNT_BANNED` tratado globalmente
(`src/lib/auth/banned.ts` + `/conta-bloqueada`), cadastro com sessão direta (D-A2), MFA conforme `modelo.md` §15.4.

## Revisão

Checklist da área (lead-frontend §7): **12/14 ok, 2 parciais**.
- ok: lint/typecheck/build; testes unitários (347); `"use client"` só em folhas e nenhum segredo no bundle; renderização e cache por rota em `rotas.md`;
  metadata única + canonical + OG, sitemap e robots; Lighthouse dentro das metas; imagens/fontes sem CLS; tokens (literais só em `themeColor` e no manifest,
  que não aceitam `var()`); formulários validam no cliente e no servidor com estados; tracking N/A (SR-FE-28: sem analytics); 404/500 próprias;
  cabeçalhos conforme threat model §8; nenhum arquivo fora do escopo (conferido por hash antes/depois de cada rodada).
- parcial: **JSON-LD** não entrou (SR-FE-53 proíbe `dangerouslySetInnerHTML` nas estáticas — decisão com o lead-seguranca); **axe** automatizado só via
  Lighthouse (A11y 100 em `/` e `/entrar`); telas do app checadas por semântica/Playwright, sem varredura axe.

Falhas encontradas na revisão (todas corrigidas por mim, abaixo): sonda `new Function` do Zod 4 violando a CSP no build de produção (o E2E caso (a) falhou),
404 de URL inexistente com todos os scripts bloqueados, cookie de sessão das Server Actions sem `Secure` em https, `/auth/callback` sem `Cache-Control`,
`/favicon.ico` caindo no 404, 75 arquivos da rodada 1 fora do Prettier.

## Correções feitas pelo lead

- `src/**` (75 arquivos da rodada 1) — `prettier --write` (o `pnpm verify` exige `format:check`).
- `src/lib/zod.ts` (novo) + imports em `src/lib/env.ts`, `src/lib/profile/schema.ts`, `src/lib/validation/auth.ts`, `src/lib/classes/schema.ts`,
  `src/app/(auth)/auth/callback/route.ts` — `z.config({ jitless: true })` antes de qualquer schema: o Zod 4 testava `new Function("")` ao criar `z.object`,
  a CSP sem `'unsafe-eval'` bloqueava e gerava `securitypolicyviolation` (quebrava a fixture SR-FE-65 e tirava 4 pontos de BP em `/entrar`).
  `src/lib/zod.test.ts` garante o modo e impede import de valor direto de `zod` em `src/`.
- `src/app/[...slug]/page.tsx` (novo) — URL inexistente renderizada por requisição (`connection()` + `notFound()`), com o nonce da CSP. Tentei antes
  `connection()` no `not-found.tsx` e **reverti**: tirou `/`, `/termos` e `/privacidade` do CDN (passaram a `private, no-store`). Comentário no
  `src/app/not-found.tsx` proíbe torná-lo dinâmico.
- `src/lib/supabase/server.ts` — `cookieOptions.secure` igual ao do proxy (https ⇒ `Secure`) nos cookies gravados por Server Actions/Route Handlers (SR-FE-04).
- `src/app/(auth)/auth/callback/route.ts` — `NextResponse.redirect` com `Cache-Control: private, no-store` (SR-FE-61); cookies da sessão nova continuam na resposta.
- `next.config.ts` — rewrite `/favicon.ico` → `/brand/pwa/favicon.ico`.
- `docs/frontend/rotas.md` — rota `[...slug]`, rewrite do favicon, pendências §6.1 marcadas como resolvidas e medição do lead.

## Evidências finais

- `pnpm verify` (format:check → lint → typecheck → test → build) → **exit 0**; Vitest **24 arquivos, 347 testes**; ESLint 0 warnings.
- `pnpm build` → `○` `/`, `/termos`, `/privacidade`, `/offline`, `/_not-found`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`; `ƒ` app, auth, admin, `/[...slug]`.
- E2E no build de produção (`pnpm start --port 3100` + `set -a; . ./.env.local; set +a; pnpm exec playwright test tests/e2e/shell.spec.ts`) →
  **8/8** (mobile-chromium + mobile-webkit): cadastro → onboarding → Início; aluno em `/admin` → 404; exclusão de conta pela tela e login seguinte falha;
  `/offline` 200 — com a fixture que falha em qualquer violação de CSP. Antes das correções: caso (a) falhava com `script-src eval @ /cadastrar`.
- Lighthouse mobile (lighthouse 13.6.0, mediana de 3): **`/` Perf 100 · A11y 100 · BP 100 · SEO 100**, LCP 0,79 s, CLS 0, TBT 82 ms;
  `/entrar` Perf 100 · A11y 100 · BP 100 · SEO 66 (esperado: `noindex`). JS de primeira carga da landing ≈ 155 KB gzip (meta < 170 KB).
- `curl -sI` (build de produção): `/`, `/termos`, `/privacidade`, `/offline` com CSP estática e `s-maxage=31536000` (`x-nextjs-cache: HIT`);
  `/entrar` e `/inicio` com CSP com nonce + hash do tema e `private, no-store`; `/inicio` sem sessão → 307 `/entrar?voltar=/inicio` com CSP;
  HSTS, nosniff, Referrer-Policy, X-Frame-Options DENY, COOP, CORP, Permissions-Policy em todas; `/sw.js` `no-cache, no-store` + CSP própria;
  404 de URL inexistente: 9/9 `<script>` com nonce; `/auth/callback` com `token_hash` real de recuperação → 307 + `set-cookie sb-*` + `private, no-store`.
- PWA (Playwright, Chromium): SW ativo com escopo `/`; manifest `BitEnglish`, `start_url /inicio`, `standalone`, 3 ícones; offline → "Sem internet por aqui".
- Segurança: `rg "getSession\("` = 0; `dangerouslySetInnerHTML` só no script de tema (constante, hash na CSP); `SUPABASE_SECRET_KEY` só em `env.ts`
  (validação de servidor) e testes; `.next/static` com 0 ocorrências do valor da secret key e de `sb_secret_`; 0 referências a chaves legadas.

## Contratos publicados/alterados

- `docs/frontend/rotas.md` — **novo** (contrato para infra e QA): todas as rotas, renderização, cache, CSP, sessão/DAL, SW, indexação, `STATIC_PATHS`,
  `PROTECTED_PREFIXES`, `matcher`, `CSP_MODE` por ambiente, Lighthouse.
- `src/lib/env.ts` — `CSP_MODE` (`enforce` | `report-only`, padrão `enforce`) validada no boot.
- Base para as ondas 2 e 3 (assinaturas nos relatórios O1-FE-01.1 e .3): DAL `requireUser`/`requireAdmin`/`getMyProfile`, `safeRedirectPath`,
  `translateDbError`, `isAccountBanned`/`handleAccountBanned` (usar em toda chamada de RPC), `@/lib/zod` (único import de valores do Zod), `SUB_ROUTES`.

## Pendências, riscos e dependências de outras áreas

1. **lead-qa** — `tests/e2e/smoke.spec.ts` ainda espera o placeholder antigo (título/h1 "BitEnglish"): `pnpm test:e2e` completo falha nele. Fora do meu escopo.
   Também: teste negativo do SR-FE-65 (provar que a fixture detecta injeção) e axe nas telas do app (Onda 4).
2. **lead-infra** — `docs/infra/env.md` diz que `CSP_MODE` inválido "vale enforce"; o `env.ts` agora derruba o boot (fail-fast, como as demais). Alinhar o texto.
   CI precisa de Supabase para os casos (a)–(c) do `shell.spec.ts` (hoje pulados sem chaves reais).
3. **lead-seguranca** (revisar no gate da Onda 4): (a) exceção única de `dangerouslySetInnerHTML` = script de tema constante, liberado por
   `'sha256-…'` só na CSP com nonce (acréscimo ao §8.7); (b) "Sair" usa `scope: "local"` e "Sair de todos os dispositivos" `scope: "global"` (o SR-FE-14
   diz global por padrão; o critério de verificação continua atendido); (c) risco residual de **enumeração de e-mail** no cadastro por causa da D-A2
   (e-mail novo vai ao onboarding; existente recebe mensagem neutra); (d) JSON-LD pendente; (e) `env.ts` lê o nome `SUPABASE_SECRET_KEY` sem `server-only`
   (é carregado pelo `next.config.ts`; `getServerEnv()` lança no navegador; bundle limpo).
4. **lead-dados** — SR-FE-18: limite de 5 tentativas/h por usuário na exclusão de conta exige tabela/RPC; hoje vale só o limite nativo do Auth.
5. Should não feitos (enxuto): SR-FE-12 consulta HIBP (só lista local de senhas comuns); Turnstile desligado (D-A4); "Nova versão disponível" do SW e push (Onda 3);
   `/conta-bloqueada` sem motivo do ban (texto genérico).
6. BAIXA — admin que ainda não concluiu o onboarding perde o `?voltar=/admin` (o gate de `(main)` manda para `/onboarding`); depois de concluir, o caminho
   Configurações › Admin funciona.
7. `[PH]` a validar pelo usuário: controlador, e-mail de contato, foro e mecanismo de transferência internacional nos Termos/Privacidade (texto-base, não
   jurídico final); microcopy de estados vazios criada pelos subs (lista nos relatórios .1 e .3).
8. Usuários de teste `*@bitenglish.test` ficaram no Supabase **local** (somem com `pnpm db:reset`); o admin do seed está sem fator TOTP (unenroll feito).
9. Operação: `/brand/*` fica em cache-first no SW — ao trocar um asset de marca, subir `CACHE_VERSION` em `public/sw.js`. URL inexistente agora passa por função
   (rota `[...slug]`), como qualquer rota que já passa pelo proxy.
