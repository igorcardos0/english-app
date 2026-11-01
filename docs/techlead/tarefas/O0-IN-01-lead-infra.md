# Tarefa O0-IN-01 — Fundação do repositório e CI
Para: lead-infra | De: techlead | Onda: 0 | Tipo: IMPLEMENTACAO

## Contexto
BitEnglish é um PWA mobile-first e gratuito para adultos brasileiros aprenderem vocabulário de inglês jogando mini-jogos em pixel art
(sem nenhum recurso de voz). Stack fixada pelo usuário: **um único app Next.js full-stack na Vercel + Supabase (planos gratuitos)**,
com simplicidade máxima. Raiz do projeto: `X:\projects\english-app` (ainda sem git; só existe `docs/techlead/`).
Plano: `docs/techlead/PLANO.md` (ler §7, §8, §9, §14, §15). ADRs: `docs/techlead/adr/ADR-001` a `ADR-008`.
Nesta onda rodam em paralelo: lead-design (`design/**`, `public/brand/**`, `src/styles/tokens.css`), lead-dados (`supabase/**`, `content/schema.json`, `docs/dados/**`) e lead-seguranca (`docs/seguranca/**`).

## Objetivo
Deixar o app Next.js pronto para desenvolver e verificar (lint, typecheck, testes, build, CI), sem nenhuma funcionalidade de produto.

## Entregáveis
- `git init` com `.gitignore` adequado (Next.js, env, Supabase, Playwright). **Sem commit** (não autorizado).
- Scaffold Next.js (App Router, `src/`, TypeScript `strict`, Tailwind CSS, ESLint flat config, Prettier) com **pnpm**; versões estáveis atuais confirmadas com `npm view <pkg> version`.
- Scripts em `package.json`: `dev`, `build`, `start`, `lint`, `typecheck`, `test` (Vitest), `test:e2e` (Playwright), `format`, e `db:start`, `db:stop`, `db:reset`, `db:test`, `db:types` usando a CLI `supabase` como **devDependency** (o tipo gerado vai para `supabase/types/database.ts`).
- Vitest + Testing Library (jsdom) com 1 teste de exemplo; Playwright com projetos mobile Chromium (Pixel 7) e WebKit (iPhone 14) e 1 teste de exemplo em `tests/e2e/smoke.spec.ts` (o lead-qa substitui na Onda 4).
- `src/lib/env.ts`: validação de env com Zod no boot (separando variáveis públicas e de servidor) + `.env.example` + `docs/infra/env.md` (cada variável: propósito, exemplo fictício, onde é usada, obrigatória?). Variáveis previstas: URL e chave pública do Supabase, chave de servidor do Supabase, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, chave pública/privada VAPID e `VAPID_SUBJECT`, `AI_TUTOR_ENABLED` (padrão `false`), `ANTHROPIC_API_KEY` (opcional). **Confirme na documentação oficial do Supabase a nomenclatura atual das chaves** (anon/service_role vs publishable/secret) e use a vigente.
- `.github/workflows/ci.yml`: install (`--frozen-lockfile`) → lint → typecheck → test → build (env fictícia válida), com actions fixadas por SHA e permissões mínimas.
- `vercel.json` mínimo (sem crons ainda; o bloco `crons` será acrescentado na Onda 3).
- `docs/infra/vercel-supabase.md`: como criar os projetos gratuitos (Vercel Hobby, Supabase Free) na região mais próxima de São Paulo, e os **limites vigentes dos planos gratuitos** relevantes ao plano (tamanho de banco, conexões/mensagens Realtime, pausa por inatividade, e-mails de Auth, frequência do Cron na Vercel Hobby, restrição de uso comercial), cada um com link da fonte oficial e data da consulta.
- `src/app/layout.tsx` e `src/app/page.tsx` mínimos (placeholder; o lead-frontend substitui na Onda 1).

## Critérios de aceite (verificáveis)
- [ ] `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` passam sem erros nem warnings novos.
- [ ] `pnpm test:e2e` executa o teste de exemplo (instale os browsers do Playwright localmente se preciso).
- [ ] Com uma variável obrigatória ausente/inválida, `pnpm build` ou o boot falha com mensagem clara apontando a variável.
- [ ] `pnpm supabase --version` funciona pela devDependency (sem instalação global).
- [ ] Versões fixadas e listadas no relatório com o resultado de `npm view`.
- [ ] Nenhum commit criado.

## Escopo de arquivos
- Pode criar/alterar: `package.json`, `pnpm-lock.yaml`, `.gitignore`, `.npmrc`, `tsconfig.json`, `next.config.*`, `eslint.config.*`, `.prettierrc*`, `postcss.config.*`, `vitest.config.*`, `vitest.setup.*`, `playwright.config.*`, `tests/e2e/smoke.spec.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` (mínimo), `src/lib/env.ts`, `.env.example`, `vercel.json`, `.github/**`, `docs/infra/**`, `README.md`.
- Não pode alterar: `supabase/**`, `content/**`, `design/**`, `public/brand/**`, `src/styles/tokens.css`, `docs/dados/**`, `docs/design/**`, `docs/seguranca/**`, `docs/techlead/**`.

## Entradas (contratos e referências)
- `docs/techlead/PLANO.md` — plano mestre.
- `docs/techlead/adr/ADR-001-app-unico-nextjs.md`, `ADR-002-hospedagem-vercel-supabase.md`, `ADR-005-renderizacao-e-pwa.md`.
- Ambiente: Node 24.22, pnpm 12.11, git 2.55, Docker Desktop rodando, GitHub CLI instalado. A CLI do Supabase **não** está instalada globalmente (não instalar global).

## Restrições
- Simplicidade é requisito do usuário: nada de monorepo, Turborepo, Docker para o app, Kubernetes ou observabilidade paga.
- TypeScript strict; código e nomes de arquivo em inglês; docs em PT-BR.
- Sem segredos reais em lugar nenhum. Sem `git commit`, push, deploy ou criação de contas.

## Fora de escopo
- Schema/migrations do banco, design tokens, telas, deploy, contas Vercel/Supabase.

## Entrega
Escreva o relatório completo em `docs/techlead/relatorios/O0-IN-01-lead-infra.md` e retorne o resumo no formato do protocolo (≤ 40 linhas).
