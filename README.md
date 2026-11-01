# BitEnglish

PWA gratuito e mobile-first para aprender vocabulário de inglês com mini-jogos em pixel art (sem voz).
Um único app **Next.js** full-stack (App Router) hospedado na **Vercel**, com **Supabase** (Postgres + RLS, Auth,
Realtime) como banco e autenticação. Plano do projeto: [`docs/techlead/PLANO.md`](docs/techlead/PLANO.md).

## Pré-requisitos

- **Node.js 24** (`engines.node: 24.x`)
- **pnpm 12** — a versão exata está em `packageManager` no `package.json` (com Corepack ou instalação própria do pnpm)
- **Docker** em execução — necessário só para o Supabase local (`pnpm db:start`)
- A CLI do Supabase **não** precisa de instalação global: ela é uma devDependency (`pnpm supabase --version`)

## Rodando localmente

```bash
pnpm install                    # instala as dependências (lockfile fixo)
cp .env.example .env.local      # valores fictícios; ajuste os do Supabase no passo seguinte
pnpm db:start                   # sobe o Supabase local em Docker e imprime URL e chaves
#   copie para .env.local: API_URL -> NEXT_PUBLIC_SUPABASE_URL,
#   PUBLISHABLE_KEY -> NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SECRET_KEY -> SUPABASE_SECRET_KEY
#   (para rever depois: pnpm supabase status -o env)
pnpm dev                        # http://localhost:3000
```

Se alguma variável estiver ausente ou inválida, `pnpm dev`, `pnpm build` e `pnpm start` param com a lista de
problemas. O catálogo completo está em [`docs/infra/env.md`](docs/infra/env.md).

Para os testes E2E, instale uma vez os navegadores do Playwright (ficam no cache do usuário):

```bash
pnpm exec playwright install chromium webkit
```

## Scripts

| Script              | O que faz                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`          | Servidor de desenvolvimento (Turbopack)                                                                                                     |
| `pnpm build`        | Build de produção (valida a env antes)                                                                                                      |
| `pnpm start`        | Serve o build de produção                                                                                                                   |
| `pnpm lint`         | ESLint (flat config do Next.js + TypeScript + Prettier), falha com qualquer warning                                                         |
| `pnpm typecheck`    | `next typegen` (tipos de rotas) + `tsc --noEmit`                                                                                            |
| `pnpm test`         | Testes unitários e de componentes (Vitest + Testing Library), execução única                                                                |
| `pnpm test:e2e`     | Testes E2E (Playwright) em `mobile-chromium` (Pixel 7) e `mobile-webkit` (iPhone 14); faz build e sobe o app na porta 3100 com env fictícia |
| `pnpm format`       | Formata com Prettier                                                                                                                        |
| `pnpm format:check` | Confere a formatação (usado no CI)                                                                                                          |
| `pnpm verify`       | Portão local antes de entregar: `format:check` → `lint` → `typecheck` → `test` → `build`, em sequência (para no primeiro erro)              |
| `pnpm design:check` | Contratos do design: tokens em sincronia, contraste WCAG e assets de marca (`design/tokens/*.mjs`, `design/scripts/check-brand.mjs`)        |
| `pnpm db:start`     | Sobe o Supabase local (Docker)                                                                                                              |
| `pnpm db:stop`      | Para o Supabase local                                                                                                                       |
| `pnpm db:reset`     | Recria o banco local aplicando migrations e seed                                                                                            |
| `pnpm db:test`      | Testes do banco (pgTAP)                                                                                                                     |
| `pnpm db:types`     | Gera `supabase/types/database.ts` a partir do banco **local**                                                                               |

O CI roda em todo PR e push na `main`:

- `.github/workflows/ci.yml`: job `verify` (`pnpm install --frozen-lockfile` → `lint` → `format:check` → `typecheck` →
  `test` → `build`) e job `design` (`design:check`, sem dependências).
- `.github/workflows/security.yml` (também semanal): segredos (gitleaks, árvore e histórico), lint dos workflows
  (actionlint + zizmor), dependências (`pnpm audit`, assinaturas e OSV-Scanner), SAST (Semgrep), segredos no bundle do
  cliente e banco (pgTAP + Security Advisor do Supabase). Requisitos: `docs/seguranca/threat-model.md` §9.

Hook local opcional contra segredos no commit (repositório privado, sem push protection), em `.git/hooks/pre-commit`:
`docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f git --staged --config .gitleaks.toml --redact --no-banner .`

## Estrutura de pastas e responsáveis

```text
english-app/
├── src/
│   ├── app/          # rotas (App Router): marketing, auth, app, admin, api
│   ├── components/  games/  lib/  hooks/
│   └── styles/       # tokens.css (gerado pelo design)
├── public/           # brand/, icons/, sw.js
├── design/tokens/    # tokens DTCG + build
├── supabase/         # config.toml, migrations/, seed.sql, tests/ (pgTAP), types/database.ts
├── content/          # pacote de conteúdo (JSON), schema e validador
├── tests/e2e/  tests/load/
├── docs/             # techlead, design, dados, seguranca, qa, infra, frontend
└── .github/workflows/
```

| Caminho                                                                                                                                               | Responsável    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `src/**` (exceto `src/styles/tokens.css`), `public/sw.js`, `public/icons/**`, `next.config.*`, `docs/frontend/**`                                     | lead-frontend  |
| `design/**`, `src/styles/tokens.css`, `public/brand/**`, `docs/design/**`                                                                             | lead-design    |
| `supabase/**`, `content/**`, `docs/dados/**`                                                                                                          | lead-dados     |
| Configs da raiz (`package.json`, `tsconfig.json`, ESLint, Prettier, Vitest, Playwright), `.github/**`, `vercel.json`, `.env.example`, `docs/infra/**` | lead-infra     |
| `tests/e2e/**`, `tests/load/**`, `docs/qa/**`                                                                                                         | lead-qa        |
| `docs/seguranca/**`                                                                                                                                   | lead-seguranca |
| `docs/techlead/**`                                                                                                                                    | techlead       |

## Documentação

- [`docs/infra/env.md`](docs/infra/env.md) — variáveis de ambiente, ambientes e API de `src/lib/env.ts`
- [`docs/infra/vercel-supabase.md`](docs/infra/vercel-supabase.md) — criação dos projetos na Vercel e no Supabase e limites dos planos gratuitos
- [`docs/techlead/PLANO.md`](docs/techlead/PLANO.md) — plano do projeto e ADRs em `docs/techlead/adr/`
