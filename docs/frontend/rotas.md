# Rotas do BitEnglish — renderização, cache, CSP, sessão e indexação

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O1-FE-01.2 |
| 1.1 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O2-FE-02.2 — rotas de estudo/jogos da Onda 2, `public/emoji/**`, chunks por jogo, Lottie sob demanda, números |
| 1.2 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O3-FE-03.2 — rotas sociais, admin, push e tutor da Onda 3 (3 frentes), modelo de proteção das APIs, números de bundle e Lighthouse |

Contrato do frontend para **infra** (Vercel/CDN) e **QA** (E2E, Lighthouse, ZAP). Fonte das regras: `docs/seguranca/threat-model.md` §8
(SR-FE-04, 19, 50–63, 66, 67, 69). Código: `src/lib/security/headers.ts` (CSP e cabeçalhos), `src/proxy.ts` (nonce + sessão),
`src/lib/security/protected-routes.ts` (rotas que exigem sessão), `next.config.ts` (`headers()`), `public/sw.js` (service worker).

Legenda — **Render.**: `○` estática (gerada no build, servida pelo CDN) · `ƒ` dinâmica (por requisição). **CSP**: *estática* = sem nonce,
`script-src 'self' 'unsafe-inline'`, via `next.config` · *nonce* = `script-src 'self' 'nonce-<128 bits>' '<hash do script de tema>' 'strict-dynamic'`,
via `src/proxy.ts` · *SW* = CSP própria do service worker · *base* = só os cabeçalhos fixos (não é documento HTML).
**Proxy** = o `src/proxy.ts` redireciona para `/entrar?voltar=<caminho+query>` sem sessão (só UX). **DAL** = checagem real no servidor.

## 1. Tabela de rotas

Rotas existentes no build de 2026-11-01 (`pnpm build`, Next.js 16.4.3/Turbopack — O3-FE-03.2, 58 rotas). Rotas do plano ainda não implementadas aparecem em §1.2.

### 1.1 Implementadas

| Grupo | Rota | Arquivo | Render. | `Cache-Control` esperado | CSP | Proxy exige sessão | DAL (servidor) | Service worker | Indexação |
|---|---|---|---|---|---|---|---|---|---|
| (marketing) | `/` | `src/app/(marketing)/page.tsx` | ○ | `s-maxage=31536000` (CDN; o Next invalida a cada deploy) | estática | não | — | navegação: rede; sem rede → `/offline` | sim (sitemap, canonical `/`) |
| (marketing) | `/termos` | `src/app/(marketing)/termos/page.tsx` | ○ | `s-maxage=31536000` | estática | não | — | idem | sim |
| (marketing) | `/privacidade` | `src/app/(marketing)/privacidade/page.tsx` | ○ | `s-maxage=31536000` | estática | não | — | idem | sim |
| — | `/offline` | `src/app/offline/route.ts` (Route Handler `force-static`) | ○ | `s-maxage=31536000` | estática | não (o proxy sai antes, sem sessão nem nonce) | — | **pré-carregada** no install (única página em cache) | não (`noindex` + `Disallow`) |
| (auth) | `/entrar` | `src/app/(auth)/entrar/page.tsx` | ƒ | `private, no-cache, no-store, max-age=0, must-revalidate` | nonce | não | `getSessionUser` (logado → `/inicio`) | rede; sem rede → `/offline` | não (`noindex` no layout de auth + `Disallow`) |
| (auth) | `/entrar/verificacao` | `src/app/(auth)/entrar/verificacao/page.tsx` | ƒ | idem | nonce | não | `getSessionUser` | idem | não |
| (auth) | `/cadastrar` | `src/app/(auth)/cadastrar/page.tsx` | ƒ | idem | nonce (Turnstile desligado, D-A4) | não | `getSessionUser` | idem | não |
| (auth) | `/verificar-email` | `src/app/(auth)/verificar-email/page.tsx` | ƒ | idem | nonce | não | — | idem | não |
| (auth) | `/recuperar-senha` | `src/app/(auth)/recuperar-senha/page.tsx` | ƒ | idem | nonce | não | — | idem | não |
| (auth) | `/redefinir-senha` | `src/app/(auth)/redefinir-senha/page.tsx` | ƒ | idem | nonce | não | `getSessionUser` | idem | não |
| (auth) | `/auth/callback` | `src/app/(auth)/auth/callback/route.ts` | ƒ | `private, no-store` esperado (hoje o `307` de código inválido sai sem `Cache-Control`; o de sucesso grava sessão — ver §6.1 item 3) | nonce (resposta é redirect) | não | troca o código pela sessão; `next` via `safeRedirectPath` | idem | não |
| — | `/conta-bloqueada` | `src/app/conta-bloqueada/page.tsx` | ƒ | `private, no-cache, no-store…` | nonce | não (o banido ainda tem sessão) | própria página | idem | não (`noindex` + `Disallow`) |
| (app) | `/onboarding` | `src/app/(app)/onboarding/**` | ƒ | `private, no-cache, no-store…` | nonce | **sim** | `requireUser` (`(app)/layout.tsx`) | idem | não |
| (app)/(main) | `/inicio` | `src/app/(app)/(main)/inicio/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` + gate de onboarding | idem | não |
| (app)/(main) | `/estudar` | `…/estudar/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/estudar/etapa/[etapaId]` | `…/(main)/estudar/etapa/[etapaId]/page.tsx` (.1) | ƒ | idem | nonce | **sim** | `requireUser` + RPC `get_stage_content` | idem | não |
| (app)/(main) | `/revisao` | `…/(main)/revisao/**` (.1) | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/jogos` (hub) | `…/(main)/jogos/page.tsx` (+ `loading.tsx`) | ƒ | idem | nonce | **sim** | `requireUser` + `getStudyPath()` | idem | não |
| (app)/(main) | `/jogos/[slug]` (escolher etapa) | `…/(main)/jogos/[slug]/page.tsx` | ƒ (slug inválido → `notFound()`, 404 real) | idem | nonce | **sim** | `requireUser` + `getStudyPath()` | idem | não |
| (app)/(main) | `/perfil/conquistas` | `…/(main)/perfil/conquistas/page.tsx` (.3) | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(focus) | `/estudar/etapa/[etapaId]/jogar/[slug]` | `…/(focus)/estudar/etapa/[etapaId]/jogar/[slug]/page.tsx` (.1) | ƒ | idem | nonce | **sim** | `requireUser` + `start_game_session`/`complete_game_session` (Server Actions) | idem | não |
| (app)/(focus) | `/estudar/etapa/[etapaId]/resultado` | `…/(focus)/estudar/etapa/[etapaId]/resultado/page.tsx` (.1) | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(focus) | `/jogos/[slug]/jogar?etapa=<id>` (jogo livre) | `…/(focus)/jogos/[slug]/jogar/page.tsx` (.1) | ƒ | idem | nonce | **sim** | `requireUser` + etapa desbloqueada e compatível (senão volta para `/jogos/[slug]`) | idem | não |
| (app)/(focus) | `/revisao/jogar` | `…/(focus)/revisao/jogar/page.tsx` (.1) | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/ranking` | `…/ranking/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/chat` | `…/chat/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/perfil` | `…/perfil/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/perfil/configuracoes` | `…/perfil/configuracoes/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/perfil/configuracoes/excluir-conta` | `…/perfil/configuracoes/excluir-conta/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/perfil/configuracoes/seguranca` | `…/perfil/configuracoes/seguranca/page.tsx` | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app)/(main) | `/ranking?aba=pessoas\|turmas&periodo=semana\|mes\|temporada&modo=soma\|media` (+ `&limite=100`) | `…/(main)/ranking/page.tsx` (+ `loading.tsx`) (.2) | ƒ | `private, no-cache, no-store…` | nonce | **sim** | `requireUser` + RPC `get_ranking` (valores fora da lista → padrão) | rede | não |
| (app)/(main) | `/turma` | `…/(main)/turma/page.tsx` (.2) | ƒ (sem turma → `redirect('/turma/entrar')`) | idem | nonce | **sim** | `requireUser` + `class_members`/`classes` (sem `invite_code`) + `get_ranking` | idem | não |
| (app)/(main) | `/turma/entrar?codigo=` | `…/(main)/turma/entrar/page.tsx` (.2) | ƒ (`?codigo=` só preenche se válido) | idem | nonce | **sim** | `requireUser` + Server Action `joinClassAction` (Zod + `join_class_by_code`) | idem | não |
| — | `/t/[codigo]` (convite) | `src/app/t/[codigo]/route.ts` (.2) | ƒ (Route Handler, `307`) | `private, no-store` + `X-Robots-Tag: noindex` | nonce (resposta é redirect) | não (lê a sessão só para escolher o destino) | normalização = `join_class_by_code` (`raio7k2` → `RAIO-7K2`); logado → `/turma/entrar?codigo=`, deslogado → `/cadastrar?codigo=` (navegacao.md §7); malformado → mesmo destino sem parâmetro | idem | não (`Disallow: /t/`) |
| (app)/(main) | `/tutor` | `…/(main)/tutor/page.tsx` (.2) | ƒ ("Em breve" com qualquer valor das flags) | idem | nonce | **sim** | `requireUser` (lê só `profiles.suspended_until`) | idem | não |
| (app)/(main) | `/chat` (lista) | `…/(main)/chat/**` (.1) | ƒ | idem | nonce | **sim** | `requireUser` | idem | não |
| (app) | `/chat/geral`, `/chat/turma`, `/chat/dm/[conversaId]` | `src/app/(app)/**/chat/**` (.1) | ƒ | idem | nonce (Realtime por `ws(s)` do Supabase em `connect-src`) | **sim** | `requireUser` + RLS `can_access_room`; Realtime só da sala aberta | idem | não |
| (app)/(main) | `/u/[perfilId]` (+ `loading.tsx`) | `…/(main)/u/**` (.1; O3-FE-04) | ƒ (o próprio id → `/perfil`; inexistente ou banido → `notFound()`; erro → ErrorState) | idem | nonce | **sim** | `requireUser` + `get_public_profile` (nível, turma com emblema, conquistas, `blocked_by_me`; sem XP, datas ou e-mail) | idem | não |
| (app)/(main) | `/perfil/configuracoes/bloqueados` | `…/perfil/configuracoes/bloqueados/**` (.1) | ƒ | idem | nonce | **sim** | `requireUser` + RLS de `blocks` | idem | não |
| admin | `/admin` e `/admin/{pessoas,turmas,conteudo,moderacao,configuracoes,auditoria}` + `/admin/pessoas/[id]`, `/admin/turmas/[id]`, `/admin/moderacao/[id]`, `/admin/conteudo/erros`, `/admin/conteudo/palavra/[id]` | `src/app/admin/**` (.3) | ƒ | idem | nonce | **sim** (sem sessão → `/entrar`) | `requireAdmin` no layout, em cada página e em cada Server Action (não admin → 404; aal1 → MFA) | idem | não |
| api | `POST /api/ai/tutor` | `src/app/api/ai/tutor/route.ts` + `src/lib/ai/tutor.ts` (.2) | ƒ (`runtime = "nodejs"`, `force-dynamic`) | `private, no-store` (toda resposta) | nonce (irrelevante, JSON) | não redireciona (o proxy só renova a sessão) | ver §1.3 | rede (o SW não toca em `/api/*`) | não (`Disallow: /api/`) |
| api | `GET /api/cron/streak-reminder` | `src/app/api/cron/streak-reminder/route.ts` + `src/lib/push/**` (.2) | ƒ (`runtime = "nodejs"`, `force-dynamic`, `maxDuration = 60`) | `no-store` | — | **fora do matcher** (sem redirect; a Vercel não segue redirect) | ver §1.3 | — | não |
| — | 404 (qualquer rota inexistente) | `src/app/[...slug]/page.tsx` (ƒ, `connection()` + `notFound()`) renderiza `src/app/not-found.tsx` (que continua estático: `/_not-found` ○) | ƒ | `private, no-cache, no-store…` | nonce | não | — | idem | não (status 404 real) |
| arquivo | `/sw.js` | `public/sw.js` (`CACHE_VERSION = "v2"`; `push` + `notificationclick`: só caminho interno, foca a janela do app ou abre `/inicio`) | arquivo público | `no-cache, no-store, must-revalidate` | SW: `default-src 'self'; script-src 'self'; connect-src 'self'` | fora do matcher | — | é o próprio SW | não |
| metadata | `/manifest.webmanifest` | `src/app/manifest.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher | — | rede | — |
| metadata | `/robots.txt` | `src/app/robots.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher (`.txt`) | — | rede | — |
| metadata | `/sitemap.xml` | `src/app/sitemap.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher (`.xml`) | — | rede | — |
| assets | `/_next/static/**` | build | arquivo | `public, max-age=31536000, immutable` | base | fora do matcher | — | **cache-first** (`bitenglish-static-v2`, até 150 entradas) | — |
| assets | `/brand/**` | `public/brand/**` | arquivo | padrão do host (`public, max-age=0` local; Vercel: cache do CDN com revalidação) | base | fora do matcher | — | **cache-first** | — |
| assets | `/emoji/<code>.svg`, `/emoji/LICENSE.txt` | `public/emoji/**` (340 SVG do Twemoji v17.0.3, CC BY 4.0 — `docs/frontend/twemoji.md`) | arquivo | padrão do host (como `/brand/**`) | base | fora do matcher (extensões `.svg`/`.txt`) | — | rede (o SW só faz cache-first de `/_next/static` e `/brand`) | — |
| assets | `/brand/lottie/<name>.json` (8 efeitos, 570 KB) | `public/brand/lottie/**` | arquivo | idem | base | fora do matcher (`.json`) | — | **cache-first** (`/brand/`) | — |

Todas as respostas (inclusive assets) levam os cabeçalhos fixos de `baseSecurityHeaders`: `Strict-Transport-Security: max-age=63072000; includeSubDomains`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`,
`Cross-Origin-Resource-Policy: same-origin` e a `Permissions-Policy` do SR-FE-60. Nenhuma tem `X-Powered-By` (`poweredByHeader: false`).

### 1.2 Planejadas (ainda sem arquivo) — já cobertas pelas regras

| Rota | Render. esperada | CSP | Proxy exige sessão | Indexação |
|---|---|---|---|---|
| `/api/csp-report` (só na fase Report-Only, Onda 4/5) | ƒ | — | não | não |

O push **não** tem Route Handler `/api/push/*`: a inscrição é salva/apagada por Server Actions (`src/lib/push/actions.ts`), que já têm a checagem
nativa `Origin`×`Host` (SR-FE-33).

### 1.3 Modelo de proteção das APIs (Onda 3)

**`POST /api/ai/tutor`** (SR-FE-23..25, 33) — checagens em ordem; nenhuma requisição de saída antes do passo 8:

| # | Checagem | Falha |
|---|---|---|
| 1 | `getAiServerStatus()`: `AI_TUTOR_ENABLED=true` **e** `ANTHROPIC_API_KEY` definida | `404 {"error":"not_found"}` — o SDK nem é importado (teste unitário: 0 chamadas de `fetch`, construtor nunca chamado; E2E: 404) |
| 2 | `Origin` = origem de `NEXT_PUBLIC_SITE_URL` (ausente conta como diferente) | `403` |
| 3 | Sessão (`getSessionUser`, JWT verificado) | `401 {"error":"unauthorized"}` (JSON, sem redirect) |
| 4 | `settings.ai_tutor_enabled` | `404` |
| 5 | Corpo Zod `.strict()`: `message` 1..500; `history` ≤ 10 turnos alternados (`user` primeiro, termina em `assistant`), `content` ≤ 500 | `400` |
| 6 | Filtro de palavrões PT/EN (lista do caça-palavras + termos longos do seed) e de contato (URL, domínio, e-mail, telefone/CPF, UUID) | `422` com mensagem amigável |
| 7 | `consume_ai_quota()` (atômica no banco) | `false` → `429`; `ACCOUNT_BANNED` → `403` |
| 8 | `await import("@anthropic-ai/sdk")`, `new Anthropic({ timeout: 20_000, maxRetries: 0 })`, `messages.create({ model: "claude-haiku-5-5", max_tokens: 512, thinking: { type: "disabled" }, system: <fixo> })` — sem `tools`, sem amostragem, sem prefill; texto do aluno em `<student_message>` | erro do SDK → `502` genérico (log sem o texto) |

Saída: `stop_reason = "refusal"` ou palavrão na resposta → resposta neutra fixa; só blocos `text`; `{ reply }` em texto puro (a UI renderiza como texto, SR-FE-15).

**`GET /api/cron/streak-reminder`** (SR-FE-19..21) — Vercel Cron `0 22 * * *` (19:00 de Brasília, `vercel.json`):

| Passo | Regra |
|---|---|
| Autorização | Só `Authorization: Bearer <CRON_SECRET>`; SHA-256 dos dois valores + `crypto.timingSafeEqual` (32 bytes). `401` sem cabeçalho, valor errado, sem `Bearer`, `CRON_SECRET` ausente ou < 32 caracteres, ambiente inválido |
| Configuração | Sem `NEXT_PUBLIC_VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` → `503` com contagens 0 (nenhum alvo é reivindicado) |
| Alvos | `createAdminClient()` (secret key — contrato §2.2) → `rpc('claim_streak_reminder_targets')` (reivindicação atômica: 2ª execução no dia não devolve ninguém) |
| Envio | `web-push` sob demanda (`import()`), payload genérico `{title, body, url: "/inicio", tag: "streak-reminder"}` sem dado pessoal, `TTL` 12 h, `timeout` 10 s por envio, até 10 em paralelo, endpoint **revalidado** pela allow-list antes do POST |
| Resultado | **Uma** chamada `record_push_results(p_ok, p_failed, p_gone)` no fim (a secret key não tem DML em tabela): 404/410 → apaga a inscrição; outra falha → `failure_count + 1` (expurgo com ≥ 5); sucesso → `last_success_at` e `failure_count = 0`. Erro da RPC → `bookkeepingFailed` na resposta |
| Resposta | JSON só com contagens (`targets, sent, removed, failed, skipped`) e `Cache-Control: no-store`; logs sem endpoint, chave ou id |

## 2. `STATIC_PATHS` e a regra de inclusão (SR-FE-53)

`STATIC_PATHS = ['/', '/termos', '/privacidade', '/offline']` (`src/lib/security/headers.ts`). Essas rotas:

- são `○` no build e recebem a CSP **sem nonce** pelo `next.config.ts` (`script-src 'self' 'unsafe-inline'`, sem `'unsafe-eval'`);
- não leem `searchParams`, `cookies()`, `headers()` nem renderizam dado de usuário ou `dangerouslySetInnerHTML`;
- no `src/proxy.ts` saem logo na primeira linha (`NextResponse.next()`): sem nonce e sem tocar na sessão.

Incluir uma rota na lista exige **aprovação do lead-seguranca** e atualizar esta tabela. Uma página estática fora da lista recebe a CSP com nonce
mas o HTML pré-renderizado não tem o nonce: os scripts dela são bloqueados. Por isso o 404 de URL inexistente passa pela rota dinâmica
`[...slug]` (§6.1). **Nunca** torne `src/app/not-found.tsx` dinâmico: ele está na árvore de todas as páginas e tiraria as estáticas do CDN
(verificado: com `connection()` nele, `/`, `/termos` e `/privacidade` passaram a sair com `private, no-store`).

## 3. `PROTECTED_PREFIXES` (proxy)

`/inicio`, `/estudar`, `/revisao`, `/jogos`, `/ranking`, `/chat`, `/perfil`, `/onboarding`, `/turma`, `/u`, `/tutor`, `/admin`
(`src/lib/security/protected-routes.ts`). Casa o prefixo exato e subcaminhos (`/u` casa `/u/abc`, não `/ultimo`). Sem sessão válida
(`getClaims()`) → `307` para `/entrar?voltar=<caminho+query>` (a `/` fica legível, o resto é codificado: `/entrar?voltar=/ranking%3Faba%3Dturmas`),
com a CSP com nonce e `Cache-Control: private, no-store`. O `/entrar` valida `voltar` com `safeRedirectPath`. **É só UX**: a autorização real está no
DAL (`requireUser`/`requireAdmin`); rota nova autenticada precisa dos dois.

## 4. `matcher` do proxy (exclusões)

```
/((?!_next/static|_next/image|api/cron/|favicon.ico|sw.js|manifest.webmanifest|brand/|icons/|.*\.(?:svg|png|jpg|jpeg|gif|webp|json|txt|xml)$).*)
```

Fora do proxy (sem nonce, sem sessão): `/_next/static/**`, `/_next/image`, `/api/cron/**`, `/favicon.ico` (reescrito no `next.config.ts` para
`/brand/pwa/favicon.ico`), `/sw.js`, `/manifest.webmanifest`,
`/brand/**`, `/icons/**`, `/robots.txt`, `/sitemap.xml` e qualquer arquivo com essas extensões. Todo o resto passa pelo proxy (inclusive `/api/*`,
que tem a sessão renovada, e as requisições RSC/prefetch).

## 5. `CSP_MODE` por ambiente

| Ambiente | `CSP_MODE` | Cabeçalho |
|---|---|---|
| Local (`pnpm dev`/`pnpm start`) e CI/E2E | ausente ou `enforce` | `Content-Security-Policy` |
| Vercel Preview | `report-only` até o gate da Onda 4, depois `enforce` | `Content-Security-Policy-Report-Only` (+ `report-uri /api/csp-report`) |
| Vercel Production | `enforce` (nunca lançar em Report-Only, SR-FE-64) | `Content-Security-Policy` |

Validada em `src/lib/env.ts` (`z.enum(["enforce", "report-only"]).default("enforce")`): valor desconhecido **falha no boot** (falha fechada).
A CSP estática é montada no build (`next.config.ts`); a dinâmica, a cada requisição (`src/proxy.ts`). Em `next dev` entram `'unsafe-eval'` e o
`ws://` do HMR (nunca no build de produção, SR-FE-69).

## 6. Números de performance (Lighthouse mobile, build de produção local)

`lighthouse@13.6.0`, `--form-factor=mobile` (throttling simulado padrão: 4G lento + CPU 4×), Chromium 156 headless, `pnpm start` local, mediana.

| Página | Perf | A11y | BP | SEO | LCP | CLS | TBT | Execuções |
|---|---|---|---|---|---|---|---|---|
| `/` antes (rodada 1) | 99 | 100 | 96 | 100 | 0,76 s | 0 | 101 ms | 3 |
| `/` depois (esta rodada) | **100** | **100** | **100** | **100** | **0,79 s** | **0** | **81 ms** | 4 válidas de 5 |
| `/entrar` (O1-FE-01.3) | 100 | 100 | 96 | 66 (esperado: `noindex`) | 0,79 s | 0 | 102 ms | 2 válidas de 3 |

JS de primeira carga da landing: ≈ **155 KB gzip** (10 scripts; 160,7 KB de transferência contando os cabeçalhos HTTP) — meta < 170 KB.
Fontes pré-carregadas: 2 arquivos (≈ 51,6 KB; antes 4 arquivos, 93,8 KB).

### 6.1 Pendências da rodada 2 — resolvidas pelo lead-frontend (CORRECAO)

1. **404 com scripts bloqueados** → rota dinâmica `src/app/[...slug]/page.tsx` (`connection()` + `notFound()`, metadata "Página não encontrada" e `noindex`):
   o 404 sai com nonce em 100 % dos `<script>`, sem violação de CSP, e as estáticas continuam `s-maxage=31536000` no CDN.
2. **Sonda de `eval` do Zod 4** → `src/lib/zod.ts` com `z.config({ jitless: true })`, único ponto de importação de valores do Zod em `src/`
   (garantido por `src/lib/zod.test.ts`). `/entrar` voltou a BP 100 no Lighthouse e o E2E com a fixture de CSP passa no build de produção.
3. **`/auth/callback`** → redirects com `Cache-Control: private, no-store` (`NextResponse.redirect`); cookies da sessão nova saem na mesma resposta
   (verificado com `token_hash` real de recuperação no Supabase local).
4. **Cookie `Secure` nas Server Actions** → `src/lib/supabase/server.ts` usa o mesmo `cookieOptions.secure` do proxy (https ⇒ `Secure`).
5. `/favicon.ico` → rewrite para `/brand/pwa/favicon.ico` (antes caía no 404).

Medição do lead após as correções (3 execuções, mediana): `/` Perf 100 · A11y 100 · BP 100 · SEO 100 · LCP 0,79 s · CLS 0 · TBT 82 ms; `/entrar` Perf 100 · A11y 100 · BP 100 · SEO 66 (`noindex`, esperado).

### 6.2 Onda 2 — estudo e jogos (O2-FE-02.2)

Build de produção local de 2026-11-01 (`pnpm build` + `pnpm start --port 3100`, Supabase local). O Next 16 não imprime mais o "First Load JS" na
tabela de rotas: o número abaixo é a **soma gzip (nível 9) dos `<script src>` do HTML inicial** de cada rota, com um aluno logado.

| Rota | Scripts no HTML | JS de primeira carga (gzip) | Jogo ou Lottie no HTML inicial? |
|---|---|---|---|
| `/inicio` | 15 | 202,5 KB | não |
| `/estudar` | 15 | 201,7 KB | não |
| `/estudar/etapa/[etapaId]` | 15 | 203,2 KB | não |
| `/jogos` | 15 | 201,0 KB | não |
| `/jogos/[slug]` | 15 | 202,1 KB | não |
| `/estudar/etapa/[etapaId]/jogar/[slug]` e `/jogos/[slug]/jogar` | 16 | **218,2 KB** (antes da correção do lead: 302,3 KB) | não (o jogo chega depois, por `import()`) |

- **1 chunk por jogo**, baixado só quando a partida começa (`src/games/registry.ts`): forca 5,4 KB · caça-palavras 5,7 · embaralhada 5,9 · cruzadas 6,8 ·
  digite a tradução 3,5 KB gzip (+ o chunk do jogo em si; nenhum jogo aparece no HTML de outra rota — conferido pelo marcador de cada tabuleiro nos chunks).
- **Lottie sob demanda:** o player `lottie-web/build/player/lottie_light` (45,3 KB gzip, sem expressões ⇒ sem `eval`) não está no HTML de nenhuma rota; é
  baixado no 1º efeito pedido (`import()` em `src/components/ui/lottie-effect.tsx`), junto com o JSON do efeito (`fetch` same-origin, cache em memória).
- **Corrigido pelo lead (O2-FE-02):** um chunk de 88,7 KB gzip com o Zod entrava nas rotas `jogar` pelo Sheet de report. As constantes e conversões
  puras foram para `src/lib/games/report-reasons.ts` (sem Zod, usado pelo Sheet); `report-schema.ts` (Zod) ficou só na Server Action. Medido depois:
  218,2 KB, sem Zod no cliente das rotas de jogo. Regra: componente cliente nunca importa módulo que importe `@/lib/zod`.
- App autenticado ≈ 200 KB gzip de base (React 19, Next, Supabase SSR e casca): sem meta própria no PADROES §7 (a de 170 KB é da landing, que segue em ≈ 155 KB).

Lighthouse mobile (`lighthouse@13.6.0`, `--form-factor=mobile`, throttling simulado padrão, Chromium 156 headless, sessão por cookie, 3 execuções, mediana):

| Página | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| `/jogos` | 100 | 100 | 100 | 66 (`noindex`, esperado) | 0,94 s | 0 | 76 ms |
| `/jogos/hangman/jogar?etapa=…` (forca) | 99 | 100 | 100 | 66 | 0,92 s | 0 | 117 ms |
| `/jogos/crossword/jogar?etapa=…` (cruzadas) — antes da correção | 90 | 100 | 100 | 66 | 0,93 s | 0,202 | 103 ms |
| `/jogos/crossword/jogar?etapa=…` (cruzadas) — depois da correção do lead | **100** | 100 | 100 | — | 0,9 s | **0** | 90 ms |
| `/jogos/word-search/jogar?etapa=…` (caça-palavras, medição do lead) | 99 | 100 | 100 | — | 0,9 s | 0 | 100 ms |

- **CLS 0,202 nas cruzadas** (acima da meta 0,1): o elemento que se move é a sobreposição da Intro do motor (`div.absolute` com "Palavras cruzadas…", em
  `src/games/engine/game-player.tsx`, frente .1), centralizada na área do tabuleiro: quando o tabuleiro alto das cruzadas monta (o chunk chega depois do
  esqueleto), a área cresce e a Intro desce. Na forca o CLS medido é 0. Correção sugerida à .1: Intro ancorada no topo
  (ou `position: fixed`/`sticky`) ou esqueleto com a altura do jogo. **Corrigido pelo lead:** a Intro fica ancorada no topo do tabuleiro e o tabuleiro
  monta já com a rodada (inativo até "Começar"), sem a troca esqueleto → tabuleiro; depois: CLS 0 e Perf 99–100 (3 execuções).

### 6.3 Onda 3 — social, push e tutor (O3-FE-03.2)

Build de produção local de 2026-11-01 (`pnpm build` + `pnpm start --port 3100`, Supabase local, as 3 frentes no mesmo build).
**JS de primeira carga** = soma gzip (nível 9) dos `<script src>` do HTML inicial, **sem** o `noModule` de polyfills (38,6 KB gzip; navegadores
modernos não o baixam) e sem os chunks pedidos depois da hidratação (`import()`). Aluno logado; admin de medição com aal2.

| Rota | Scripts | JS de primeira carga (gzip) | Zod no cliente? |
|---|---|---|---|
| `/` (landing, referência) | 11 | **151,5 KB** (meta < 170 KB) | não |
| `/ranking` (Pessoas e Turmas) | 16 | **235,9 KB** | não |
| `/turma` | 15 | 231,3 KB | não |
| `/turma/entrar` | 15 | 235,4 KB | não |
| `/tutor` | 14 | 230,2 KB | não |
| `/inicio` | 15 | 235,1 KB | não |
| `/estudar` | 15 | 232,0 KB | não |
| `/chat/geral` (.1) | 16 | **251,9 KB** | não |
| `/admin/pessoas` (.3) | 13 | **164,9 KB** | não |
| `/perfil/configuracoes` | 16 | 329,0 KB | **sim** (88,7 KB — `displayNameSchema` em `src/components/settings/profile-items.tsx`, desde a Onda 2) |
| `/onboarding?passo=6` | 14 | 258,6 KB | **sim** (desde a Onda 1: `displayNameSchema`/`classCodeSchema` no `onboarding-flow`) |

- Específico do Ranking: 2 chunks, **5,6 KB gzip** (filtros `SegmentedControl` + confete do pódio). O player Lottie (45 KB) só baixa no 1º confete do período.
- `/admin/**` não usa a casca `(main)` e fica em ≈ 165 KB.

**Depois das correções do lead (O3-FE-03, mesmo método, build de produção refeito):**

| Rota | Scripts | JS de primeira carga (gzip) | Antes | Zod no cliente? |
|---|---|---|---|---|
| `/inicio` | 14 | **167,8 KB** | 235,1 KB | não |
| `/ranking` | 15 | **168,6 KB** | 235,9 KB | não |
| `/turma/entrar` | 14 | 168,2 KB | 235,4 KB | não |
| `/tutor` | 13 | 162,9 KB | 230,2 KB | não |
| `/estudar` | 14 | 164,6 KB | 232,0 KB | não |
| `/chat` (lista) | 14 | 168,0 KB | — | não |
| `/chat/geral` | 15 | 252,2 KB (inclui o chunk Realtime, 75,8 KB) | 251,9 KB | não |
| `/perfil/configuracoes` | 14 | **172,9 KB** | 329,0 KB | **não** (era sim) |
| `/perfil/configuracoes/bloqueados` | 14 | 167,0 KB | — | não |

- **Realtime só nas salas:** as não lidas do header, do trilho, da lista e do card do Início passaram a vir da Server Action
  `getChatUnreadAction` (`src/lib/chat/actions.ts`); `src/lib/supabase/client.ts` (supabase-js + Realtime) só é importado pelas salas
  (`chat-room.tsx`, `use-room-channel.ts`, `use-mark-room-read.ts`). A base do app autenticado voltou para ≈ 165–170 KB.
- **Não lidas no servidor (O3-FE-04):** a fonte é `get_my_chat_rooms().unread_count` (teto 100 → "99+"). A lista e o card do Início já
  renderizam a contagem no SSR (sem CLS) e semeiam o estado da aba (`useSeedChatUnread`); o header e o trilho leem esse estado, com recontagem
  pela Server Action no máximo a cada 30 s (e ao voltar para a aba). A sala aberta chama `mark_room_read` ao abrir e ao ler o que chega
  (no máximo 1 chamada em voo; com a aba escondida, espera ela voltar) e conta 0 enquanto aberta. Não há mais localStorage de não lidas
  (as chaves antigas `bt-chat-*` são apagadas na 1ª carga) nem consultas `limit 1`/`count` por sala.
- **Nova mensagem privada (O3-FE-04):** busca no servidor (`searchPeopleAction` → `search_public_profiles`, Zod 2..40, 300 ms de espera,
  até 20 resultados); tocar numa pessoa abre a DM (`startDirectMessageAction`). Pessoas bloqueadas, nos dois sentidos, não aparecem
  (O3-DA-03 L7).
- **Zod fora do cliente:** nome de exibição e código de turma validam no cliente por módulos puros (`src/lib/profile/display-name.ts`,
  `validateClassCode` em `src/lib/classes/code.ts`); os schemas Zod do servidor são montados a partir deles (testes de paridade).
  Vale também para o onboarding. Regra para as próximas ondas: componente cliente nunca importa `**/schema.ts`.

Lighthouse mobile (`lighthouse@13.6.0`, `--form-factor=mobile`, throttling simulado padrão, Chromium 1248 headless, sessão por cookie, 3 execuções, mediana):

| Página | Perf | A11y | BP | LCP | CLS | TBT |
|---|---|---|---|---|---|---|
| `/ranking?aba=pessoas&periodo=semana` | 98 | 100 | 100 | 1,0 s | 0 | 160 ms |
| `/ranking?aba=turmas&periodo=semana&modo=soma` | 99 | 100 | 100 | 0,9 s | 0 | 90 ms |
| `/tutor` | 100 | 100 | 100 | 0,9 s | 0 | 80 ms |
| `/inicio` (com turma e o card de chat da .1) | 100 | 100 | 100 | 1,0 s | 0 | 80 ms |

## 7. Notas para a infra

- **Nada dinâmico no CDN.** Páginas `ƒ` saem com `private, no-cache, no-store`; respostas que gravam sessão levam também `Expires: 0` e `Pragma: no-cache`
  (do `@supabase/ssr`). O HTML com nonce nunca pode ser reaproveitado (SR-FE-67): não ligar PPR/`cacheComponents` nem regra de cache de borda para essas rotas.
  Em Preview, `x-vercel-cache` nunca deve ser `HIT` nelas.
- **Estáticas** (`/`, `/termos`, `/privacidade`, `/offline`): `s-maxage=31536000` gerado pelo Next; a Vercel invalida a cada deploy. Sem `stale-while-revalidate`
  porque o conteúdo só muda com deploy (não há ISR).
- **Vercel Cron**: `vercel.json` › `crons` = `/api/cron/streak-reminder` às `0 22 * * *` (UTC). Defina `CRON_SECRET` (≥ 32) e as 3 variáveis VAPID em
  Preview/Production (`docs/frontend/push.md`); a Vercel envia `Authorization: Bearer <CRON_SECRET>` sozinha.
- **`/sw.js` sem cache** (`no-cache, no-store, must-revalidate`) e com `Content-Type: application/javascript; charset=utf-8`. O registro usa
  `updateViaCache: "none"`. Mudou o `sw.js` ou a página offline? Troque `CACHE_VERSION` em `public/sw.js`.
- **Cookies de sessão**: em `https` saem com `Secure; SameSite=Lax; Path=/` (o proxy passa `cookieOptions.secure` quando `NEXT_PUBLIC_SITE_URL` é https).
- **Preview nunca é indexado**: com `VERCEL_ENV=preview` o `robots.txt` vira `Disallow: /` e as páginas saem com `<meta name="robots" content="noindex, nofollow">`.
- `NEXT_PUBLIC_SITE_URL` é a base de canonical, Open Graph, sitemap e robots: em Preview use a URL estável do branch.

## 8. Ao criar uma rota nova

1. Autenticada? Coloque sob um prefixo de `PROTECTED_PREFIXES` (ou acrescente o prefixo em `src/lib/security/protected-routes.ts` + teste) **e** chame
   `requireUser`/`requireAdmin` no servidor. Acrescente o prefixo ao `Disallow` (o `robots.ts` já usa a lista).
2. Pública e estática? Ela continua **dinâmica com nonce** até entrar em `STATIC_PATHS` (exige aprovação do lead-seguranca, §2) e no `sitemap.ts`.
3. Route Handler com dado pessoal: `Cache-Control: private, no-store` explícito. Nada de `'use cache'`/`revalidate` com dado por usuário.
4. Arquivo novo em `public/` com extensão fora da lista do `matcher`? Avalie incluí-la para não passar pelo proxy.
5. Atualize esta tabela e rode `pnpm build` para conferir `○`/`ƒ`.
