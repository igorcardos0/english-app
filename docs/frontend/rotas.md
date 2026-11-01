# Rotas do BitEnglish — renderização, cache, CSP, sessão e indexação

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O1-FE-01.2 |
| 1.1 | 2026-11-01 | frontend-performance-seo (lead-frontend) | O2-FE-02.2 — rotas de estudo/jogos da Onda 2, `public/emoji/**`, chunks por jogo, Lottie sob demanda, números |

Contrato do frontend para **infra** (Vercel/CDN) e **QA** (E2E, Lighthouse, ZAP). Fonte das regras: `docs/seguranca/threat-model.md` §8
(SR-FE-04, 19, 50–63, 66, 67, 69). Código: `src/lib/security/headers.ts` (CSP e cabeçalhos), `src/proxy.ts` (nonce + sessão),
`src/lib/security/protected-routes.ts` (rotas que exigem sessão), `next.config.ts` (`headers()`), `public/sw.js` (service worker).

Legenda — **Render.**: `○` estática (gerada no build, servida pelo CDN) · `ƒ` dinâmica (por requisição). **CSP**: *estática* = sem nonce,
`script-src 'self' 'unsafe-inline'`, via `next.config` · *nonce* = `script-src 'self' 'nonce-<128 bits>' '<hash do script de tema>' 'strict-dynamic'`,
via `src/proxy.ts` · *SW* = CSP própria do service worker · *base* = só os cabeçalhos fixos (não é documento HTML).
**Proxy** = o `src/proxy.ts` redireciona para `/entrar?voltar=<caminho+query>` sem sessão (só UX). **DAL** = checagem real no servidor.

## 1. Tabela de rotas

Rotas existentes no build de 2026-11-01 (`pnpm build`, Next.js 16.4.3/Turbopack — O2-FE-02.2). Rotas do plano ainda não implementadas aparecem em §1.2.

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
| admin | `/admin` e `/admin/{pessoas,turmas,conteudo,moderacao,configuracoes,auditoria}` | `src/app/admin/**` | ƒ | idem | nonce | **sim** (sem sessão → `/entrar`) | `requireAdmin` no layout e em cada página (não admin → 404; aal1 → MFA) | idem | não |
| — | 404 (qualquer rota inexistente) | `src/app/[...slug]/page.tsx` (ƒ, `connection()` + `notFound()`) renderiza `src/app/not-found.tsx` (que continua estático: `/_not-found` ○) | ƒ | `private, no-cache, no-store…` | nonce | não | — | idem | não (status 404 real) |
| arquivo | `/sw.js` | `public/sw.js` | arquivo público | `no-cache, no-store, must-revalidate` | SW: `default-src 'self'; script-src 'self'; connect-src 'self'` | fora do matcher | — | é o próprio SW | não |
| metadata | `/manifest.webmanifest` | `src/app/manifest.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher | — | rede | — |
| metadata | `/robots.txt` | `src/app/robots.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher (`.txt`) | — | rede | — |
| metadata | `/sitemap.xml` | `src/app/sitemap.ts` | ○ | `public, max-age=0, must-revalidate` | base | fora do matcher (`.xml`) | — | rede | — |
| assets | `/_next/static/**` | build | arquivo | `public, max-age=31536000, immutable` | base | fora do matcher | — | **cache-first** (`bitenglish-static-v1`, até 150 entradas) | — |
| assets | `/brand/**` | `public/brand/**` | arquivo | padrão do host (`public, max-age=0` local; Vercel: cache do CDN com revalidação) | base | fora do matcher | — | **cache-first** | — |
| assets | `/emoji/<code>.svg`, `/emoji/LICENSE.txt` | `public/emoji/**` (340 SVG do Twemoji v17.0.3, CC BY 4.0 — `docs/frontend/twemoji.md`) | arquivo | padrão do host (como `/brand/**`) | base | fora do matcher (extensões `.svg`/`.txt`) | — | rede (o SW só faz cache-first de `/_next/static` e `/brand`) | — |
| assets | `/brand/lottie/<name>.json` (8 efeitos, 570 KB) | `public/brand/lottie/**` | arquivo | idem | base | fora do matcher (`.json`) | — | **cache-first** (`/brand/`) | — |

Todas as respostas (inclusive assets) levam os cabeçalhos fixos de `baseSecurityHeaders`: `Strict-Transport-Security: max-age=63072000; includeSubDomains`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`,
`Cross-Origin-Resource-Policy: same-origin` e a `Permissions-Policy` do SR-FE-60. Nenhuma tem `X-Powered-By` (`poweredByHeader: false`).

### 1.2 Planejadas (ainda sem arquivo) — já cobertas pelas regras

| Rota | Render. esperada | CSP | Proxy exige sessão | Indexação |
|---|---|---|---|---|
| `/turma/**`, `/chat/**` (salas), `/u/[perfilId]`, `/tutor` | ƒ | nonce | sim (prefixos de `PROTECTED_PREFIXES`) | não |
| `/t/[codigo]` (deep link de convite) | ƒ | nonce | não (redireciona para `/turma/entrar?codigo=`, que exige sessão) | não (`Disallow: /t/`) |
| `/api/push/*`, `/api/ia/*` (Onda 3) | ƒ | nonce (irrelevante, JSON) | não redireciona: a rota responde 401/403 (`requireUser`) | não |
| `/api/cron/streak-reminder` (Onda 3) | ƒ | — | **fora do matcher** (Bearer `CRON_SECRET`; a Vercel não segue redirect, SR-FE-19) | não |
| `/api/csp-report` (só na fase Report-Only, Onda 4/5) | ƒ | — | não | não |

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

## 7. Notas para a infra

- **Nada dinâmico no CDN.** Páginas `ƒ` saem com `private, no-cache, no-store`; respostas que gravam sessão levam também `Expires: 0` e `Pragma: no-cache`
  (do `@supabase/ssr`). O HTML com nonce nunca pode ser reaproveitado (SR-FE-67): não ligar PPR/`cacheComponents` nem regra de cache de borda para essas rotas.
  Em Preview, `x-vercel-cache` nunca deve ser `HIT` nelas.
- **Estáticas** (`/`, `/termos`, `/privacidade`, `/offline`): `s-maxage=31536000` gerado pelo Next; a Vercel invalida a cada deploy. Sem `stale-while-revalidate`
  porque o conteúdo só muda com deploy (não há ISR).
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
