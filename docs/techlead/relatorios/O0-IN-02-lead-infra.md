STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-IN-02 | Lead: lead-infra | Tipo: CORRECAO (feito pessoalmente, sem subagentes) | Data: 2026-11-01

## Delegações
| Sub | Frente | Resultado |
|---|---|---|
| nenhum | Tarefa de CORREÇÃO: o lead executa (PROTOCOLO §4) | n/a |

## Revisão
Checklist da área (itens aplicáveis a esta tarefa): 8/8 ok. Falhas encontradas **e corrigidas** durante a execução: 4 (ver "Correções").
Sem commit, push, deploy ou criação de conta. `.env.local` não foi lido, alterado nem copiado.

## Entregáveis
1. **Portas 553xx.** `.env.example`, `docs/infra/env.md` (+ seção "Portas locais do Supabase"), `ci.yml`, `security.yml` e `playwright.config.ts` usam `http://127.0.0.1:55321`.
2. **CI de segurança.** `.github/workflows/security.yml` (6 jobs do threat model §9.2), `pnpm-workspace.yaml` (supply chain §9.6), `.github/dependabot.yml` (semanal + `cooldown`, §9.7), `.gitleaks.toml` (§9.4), variável `CSP_MODE` (nº 11) em `env.md`/`.env.example`/`vercel-supabase.md`.
3. **Checks do design no CI.** Job `design` em `ci.yml` (sem `pnpm install`): `build.mjs --check`, `contrast.mjs`, `check-brand.mjs`. Script local `pnpm design:check`.
4. **`docs/infra/smtp.md`.** D-A2, riscos, Gmail com senha de app, Resend com domínio, roteiro para religar a confirmação, recuperação de senha enquanto não há SMTP. `vercel-supabase.md` ajustado a D-A2 (§1, §2.1 itens 6 e 8, §3, §5, §8, §9).
5. **`pnpm verify`** = `format:check && lint && typecheck && test && build`.

## Correções feitas pelo lead (achados ao ensaiar o CI localmente)
- `pnpm-workspace.yaml` — `trustPolicy: no-downgrade` reprovava o lockfile real (`ERR_PNPM_TRUST_DOWNGRADE`: `semver@6.3.1`, `eslint-import-resolver-typescript@3.10.1`; a PoC do threat model usava um lockfile menor). Adicionado `trustPolicyExclude` com as 2 versões exatas, comentadas (publicador e data conferidos com `npm view`).
- `.gitleaks.toml` — a proposta §9.4 dava 1 falso positivo (`generic-api-key`) em `src/lib/env.test.ts:85` (fixture de JWT legado inválido). Allowlist estreita por regex do valor (não por arquivo). Controle negativo: 3 segredos plantados e removidos do histórico → `git` detecta (exit 1).
- `security.yml` — OSV-Scanner reprovava por GHSA-g3hv-75wg-m249 (minimatch 3.1.5 e 10.2.6, moderada, só devDependencies do ESLint; `pnpm audit --prod` limpo). Exceção `NAO_ALCANCAVEL` em `.github/osv-scanner.toml`, validade **2026-11-30** (SR-IN-34), passada por `--config`. Semgrep dava 2 falsos positivos da regra Mailgun no VAPID fictício: placeholder de `.env.example`/`env.md` trocado (87 caracteres, válido na env) e `--exclude src/lib/env.test.ts` (fixture, src fora do escopo).
- `security.yml` — passo pgTAP renomeado para `000_security_gate.test.sql` (arquivo que o lead-dados criou durante a tarefa).

## Evidências finais
- `pnpm verify` → exit 0 (prettier ok; eslint 0 warnings; `next typegen` + `tsc`; vitest 4 arquivos / 60 testes; `next build`), executado às 05:06.
- `actionlint` (1.7.12, shellcheck incluso, digest do CI) → 0 erros em 2 workflows. `zizmor 1.31.1 --offline` (padrão e `--persona=auditor`) → 0 achados em `.github/`.
- Ações fixadas por SHA: `rg "uses:" | rg -v "@[0-9a-f]{40} # v"` = 0; 5 imagens Docker (6 usos) por `@sha256:`; `--frozen-lockfile` nos 3 jobs que instalam.
- Ensaio do CI em cópia limpa (arquivos visíveis ao git, sem `.env.local`): `pnpm install --frozen-lockfile` ok (582 pacotes, sem aviso de build); `pnpm audit --prod --audit-level high` e `audit signatures` (582 assinaturas) ok; OSV 0 (após a exceção); Semgrep 111 regras / 434 arquivos / 0 achados; gitleaks `git` e `dir` 0; varredura do bundle: 0 falhas + controle negativo 4 erros; `design:check` sem node_modules: 272 pares de contraste e 243 assets ok, e falha (exit 1) com `tokens.css` alterado ou asset removido.
- Job `db-security` ensaiado numa 2ª pilha Supabase (project_id e portas 563xx diferentes) com os mesmos `-x ...`: `supabase start` 34 s; `supabase test db` 20 arquivos / 1205 testes PASS; `db advisors --fail-on error` → "No issues found"; `stop --no-backup` ok.
- `.env.example` validado com `parseServerEnv` (11 variáveis) e 1:1 na mesma ordem com `env.md`.
- Grep de portas: operacionais (`.env.example`, `ci.yml`, `security.yml`, `playwright.config.ts`, `env.md`, `config.toml`, `.env.local`) = 55321. Restam **54321** só em: `src/lib/env.test.ts:15` (fixture, src fora do escopo), `docs/seguranca/**` (texto/evidências do threat model) e briefings/relatórios históricos em `docs/techlead/**`. Nenhum afeta execução.

## Contratos publicados/alterados
- `docs/infra/env.md` v1.1 e `.env.example`: porta 55321; nova variável `CSP_MODE` (servidor, padrão `enforce`).
- `docs/infra/smtp.md` (novo) e `docs/infra/vercel-supabase.md` v1.1.
- Scripts do `package.json`: `verify`, `design:check`.

## Desvios do briefing
- Arquivos fora da lista "Pode" por serem da infra por ownership (PLANO §9): `playwright.config.ts` (1 linha, porta fictícia) e `README.md` (tabela de scripts e descrição do CI). Novo `.github/osv-scanner.toml` (dentro de `.github/**`; o dono do conteúdo é o lead-seguranca). `.npmrc` não criado: o pnpm 12 lê tudo do `pnpm-workspace.yaml`.
- `pnpm verify` não inclui `design:check` (o briefing lista 5 etapas); o CI roda o design em job próprio.

## Pendências, riscos e dependências de outras áreas
- **techlead/lead-seguranca:** D-A2 diverge de SR-IN-02, SR-IN-04 e T-AUT-01; registrar como risco aceito no gate O4-SE-02. Ratificar a exceção do `osv-scanner.toml` (expira 2026-11-30; renovar ou remover antes).
- **lead-frontend (src/**):** (a) acrescentar `CSP_MODE` a `serverShape` em `src/lib/env.ts` e ao teste (tratar só `report-only` como diferente de `enforce`); (b) trocar o placeholder VAPID em `env.test.ts:19` e remover o `--exclude` do Semgrep; (c) a recuperação de senha precisa de mensagem honesta enquanto não houver SMTP (`smtp.md` §6); (d) antes de religar a confirmação, tela "confira seu e-mail" e `/auth/confirm`.
- **Árvore atual:** o O1-FE-01 está escrevendo em `src/**` em paralelo; `pnpm format:check` já aponta 9 arquivos novos de `src/` (não são da infra). O `pnpm verify` verde acima é do estado das 05:06.
- Limite diário do Gmail pessoal via SMTP: não confirmado nas páginas oficiais consultadas (anotado em `smtp.md`).
- Não executável sem GitHub: primeira execução real dos workflows (Docker no runner, `supabase start` com cache frio) fica para o primeiro push autorizado.
