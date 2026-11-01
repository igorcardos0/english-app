STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-IN-01 | Lead: lead-infra | Data: 2026-10-29

## Delegações
| Sub | Frente | Briefing | Resultado |
|---|---|---|---|
| infra-cicd-observabilidade | git init, scaffold Next.js, tooling, Vitest/Playwright, `src/lib/env.ts`, `.env.example`, `docs/infra/env.md`, CI, README | `docs/techlead/tarefas/O0-IN-01.1-infra-cicd-observabilidade.md` | CONCLUIDO_COM_RESSALVAS → aprovado após revisão e 1 correção (ESLint) |
| infra-iac-cloud | `docs/infra/vercel-supabase.md` (criação dos projetos, limites com fonte oficial, carga × cotas, upgrade) + `vercel.json` | `docs/techlead/tarefas/O0-IN-01.2-infra-iac-cloud.md` | CONCLUIDO_COM_RESSALVAS → aprovado após 2 ajustes de coerência com o `env.md` |
| infra-kubernetes-escala | — (não acionado: sem Docker/K8s para o app, por restrição do usuário) | — | — |

Relatórios dos subs: `docs/techlead/relatorios/O0-IN-01.1-infra-cicd-observabilidade.md` e `O0-IN-01.2-infra-iac-cloud.md`.

## Revisão
- Checklist universal (PROTOCOLO §7): 9/9 ok. Uma falha de integração entre áreas está descrita abaixo, no lint de `design/**`.
- Checklist da área: 11/11 itens aplicáveis ok. Itens que não se aplicam a este projeto (Vercel + Supabase, sem IaC):
  Terraform/tflint/checkov, autoscaling, Multi-AZ, probes, hadolint, helm/kubeconform, docker compose, OIDC (o CI não acessa a nuvem)
  e dashboards/SLOs (observabilidade paga está fora do escopo).
- Conferido por mim, e não só pelo relatório dos subs:
  - versões (`npm view`);
  - SHAs das actions (`git ls-remote`);
  - existência de `agentRules` no schema do Next 16.4.3;
  - nomes emitidos por `supabase status -o env`: `api_url`/`publishable_key`/`secret_key`, confirmados no binário 2.122.0;
  - duas cifras críticas do guia, nas páginas oficiais: SMTP do Supabase e Cron do Hobby.

## Correções feitas pelo lead
- `eslint.config.mjs`: as regras `react-hooks/*` do `eslint-config-next` valiam para os scripts Node de `design/**` e `content/**`.
  Isso dava falso positivo: 2 erros `rules-of-hooks` numa função `useOf` em `design/scripts/brand-inventory.mjs`. Agora as
  `react-hooks/*` ficam desligadas só nesses diretórios. Elas são derivadas da própria config do Next, para cobrir regras futuras.
  As demais regras (JS, import, TS) continuam valendo lá.
- `docs/infra/vercel-supabase.md` §2.2: o guia pedia `CRON_SECRET` ≥ 16 caracteres, mas a validação exige ≥ 32. Alinhei o guia à validação.
- `docs/infra/vercel-supabase.md` §2.2 (nota ¹) e `docs/infra/env.md` (tabela Ambientes): o valor de `NEXT_PUBLIC_SITE_URL` no Preview
  estava indefinido. Decisão registrada: a variável é obrigatória em todos os ambientes; no Preview vale a URL estável do branch.
  Um fallback para `NEXT_PUBLIC_VERCEL_URL` fica para a O5-IN-02, se o fluxo de PR exigir.

## Evidências finais (executadas por mim, com env fictícia no shell; nenhum `.env.local` ficou no disco)
| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | ok, lockfile v9.0; `pnpm ignored-builds` → só `unrs-resolver`, ignorado de propósito via `allowBuilds` |
| `pnpm lint` | **1 warning** em `design/svgo.config.mjs:71` (`import/no-anonymous-default-export`). O arquivo é do lead-design. Com ele ignorado, `eslint . --max-warnings=0` → exit 0 |
| `pnpm format:check` | ok |
| `pnpm typecheck` (`next typegen && tsc --noEmit`) | ok |
| `pnpm test` (Vitest 5) | 2 arquivos, 31 testes ok |
| `pnpm build` (Next 16.4.3, Turbopack) | ok, sem warnings; `/` estática |
| `pnpm test:e2e` | 2/2 ok (`mobile-chromium` Pixel 7, `mobile-webkit` iPhone 14), build + start na porta 3100 |
| `pnpm build` sem `NEXT_PUBLIC_SUPABASE_URL` | exit 1: "NEXT_PUBLIC_SUPABASE_URL: obrigatória, mas não definida" |
| `pnpm build` com URL inválida + `sb_secret_` na publishable + IA ligada sem chave | exit 1, com as 3 variáveis nomeadas e o motivo de cada uma |
| `pnpm build` com `VERCEL_ENV=production` sem cron/VAPID | exit 1 nomeando `CRON_SECRET`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` |
| `pnpm dev` sem URL | exit 1 com a mesma mensagem |
| `pnpm supabase --version` | 2.122.0, pela devDependency |
| actionlint 1.7.12 (imagem Docker oficial `rhysd/actionlint`) | 0 achados |
| `git log` | "does not have any commits yet". Branch `main`, **nenhum commit** |

### Versões fixadas (exatas; `npm view <pkg> version` em 2026-10-29)
| Pacote | Fixado | `npm view` | Observação |
|---|---|---|---|
| next / eslint-config-next | 16.4.3 | 16.4.3 | — |
| react / react-dom | 19.3.1 | 19.3.1 | — |
| zod | 4.6.7 | 4.6.7 | — |
| tailwindcss / @tailwindcss/postcss | 4.3.3 | 4.3.3 | — |
| vitest / vite / @vitejs/plugin-react | 5.0.5 / 8.3.5 / 6.1.2 | iguais | o `vite` é peer obrigatório |
| @testing-library/react / dom / jest-dom | 16.3.3 / 10.4.2 / 7.0.1 | iguais | — |
| jsdom | 30.1.3 | 30.1.3 | — |
| @playwright/test | 1.64.1 | 1.64.1 | — |
| prettier / eslint-config-prettier | 3.9.10 / 10.1.8 | iguais | — |
| supabase (CLI) | 2.122.0 | 2.122.0 | binário em dependência opcional por plataforma, sem postinstall |
| @types/react / @types/react-dom | 19.3.0 | 19.3.0 | — |
| @types/node | 24.19.2 | 24.19.2 (linha 24) | alinhado ao Node 24 |
| **eslint** | **9.39.5** | 10.13.0 | `eslint-plugin-react`, `-import` e `-jsx-a11y` aceitam só até `^9` (peerDependencies conferidas) |
| **typescript** | **6.0.3** | 7.0.2 | `typescript-eslint` exige `>=4.8.4 <6.1.0` |

Ambiente: Node 24.22.0, pnpm 12.11.2 (`packageManager`), `engines.node` 24.x. Actions fixadas por SHA de commit:
`actions/checkout@3d3c42e…` (v7.0.1), `pnpm/action-setup@ea17c68…` (v6.1.0, SHA do commit, não da tag anotada),
`actions/setup-node@949feb2…` (v7.1.0).

## Contratos publicados/alterados
- `docs/infra/env.md` + `.env.example`: catálogo 1:1 com 10 variáveis, nos nomes **vigentes** do Supabase (confirmados em
  https://supabase.com/docs/guides/api/api-keys em 2026-10-29). As chaves `anon`/`service_role` são legadas e serão descontinuadas no fim de 2026.
  - Sempre obrigatórias: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`), `SUPABASE_SECRET_KEY` (`sb_secret_…`), `NEXT_PUBLIC_SITE_URL`.
  - Obrigatórias só com `VERCEL_ENV=production`: `CRON_SECRET` (≥ 32), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
  - `AI_TUTOR_ENABLED`: padrão `false`.
  - `ANTHROPIC_API_KEY`: obrigatória se o tutor for ligado.
- `src/lib/env.ts`: API `getPublicEnv()` / `getServerEnv()` (esta lança erro no navegador), `parse*Env`, `assertValidEnv`.
  O `next.config.ts` chama `assertValidEnv`, então `dev`, `build`, `start` e `typegen` falham cedo. A validação recusa segredos
  (`sb_secret_`, `sk-ant-`) em qualquer `NEXT_PUBLIC_*`.
- Scripts `db:*` (lead-dados): `db:types` grava em `supabase/types/database.ts` e precisa que `supabase/types/` exista.
- `docs/infra/vercel-supabase.md`: guia de criação (não executado) e limites dos planos gratuitos, com 41 links oficiais. Inclui
  a carga do mês 12 × cotas, os gatilhos e o custo de upgrade (~US$ 45/mês) e as pendências da Onda 5.
- `vercel.json`: `framework: nextjs` e `regions: ["gru1"]` (o Hobby permite 1 região). Sem `crons`.
- Configs da raiz: ESLint flat (`docs/**` ignorado; `react-hooks` desligado em `design/**` e `content/**`), Prettier (ignora as
  pastas de outras áreas), tsconfig strict + `noUncheckedIndexedAccess` (inclui `**/*.ts`; o `content/**/*.ts` futuro entra no typecheck).

## Desvios do briefing do techlead
- Arquivos além da lista do briefing, todos configs da raiz que são do lead-infra (PLANO §9):
  - `pnpm-workspace.yaml`: só `allowBuilds`, sem `packages`. É o lugar das configs no pnpm 12;
  - `.gitattributes`: LF, para o CRLF do Windows não quebrar o Prettier;
  - `.editorconfig`, `.prettierignore` e `.github/dependabot.yml`;
  - testes junto do código: `src/app/page.test.tsx` e `src/lib/env.test.ts`.
- O CI tem um passo `format:check` a mais. O E2E fica fora do CI até a Onda 4 (lead-qa).
- `next.config.ts` tem `agentRules: false`. A opção existe no schema do 16.4.3. Sem ela, o `next dev` cria um `AGENTS.md` na raiz. O lead-frontend pode religar.

## Pendências, riscos e dependências de outras áreas
1. **lead-design (bloqueia o `pnpm lint` e o CI):** em `design/svgo.config.mjs:71`, trocar `export default { … }` por
   `const config = { … }; export default config;`. Até isso, a regra da raiz falha com 1 warning.
2. **Bloqueia o lançamento (decisão do usuário na Onda 5, idealmente já):** o SMTP embutido do Supabase só entrega para membros da
   equipe do projeto e envia 2 e-mails/h. Fonte: https://supabase.com/docs/guides/auth/auth-smtp, conferida por mim.
   Sem SMTP próprio, nenhum aluno confirma o cadastro nem recupera a senha. A opção gratuita confirmada (Resend Free: 3.000/mês,
   100/dia) exige **domínio próprio verificado**, que tem custo anual (valor não confirmado). Isso se liga à decisão de domínio já
   aberta (PLANO §19) e afeta a premissa R$ 0.
3. **Cotas que exigem cuidado no desenho (frontend/dados):**
   - Realtime Free tem 2 M mensagens/mês, e o Postgres Changes conta 1 mensagem por ouvinte. O uso estimado vai de 23 % a 135 %.
     Mitigação: assinar só a sala aberta, com a tela ativa, e sem Presence na sala geral.
   - Vercel Hobby tem 4 h de Active CPU/mês, com uso estimado de 42 % a 83 %. Estourar deixa o recurso parado por até 30 dias.
     Mitigação: matcher do middleware excluindo os estáticos e `/api/cron/*` (o cron não segue redirect). A rota de cron precisa ser idempotente.
4. **Pré-requisitos do usuário (Onda 5):**
   - repositório na **conta pessoal** do GitHub (o Hobby não conecta repositório de organização);
   - CI marcado como check obrigatório na `main`;
   - 2º projeto Supabase gratuito usado como staging. A recomendação do guia gasta as 2 vagas; preciso da sua decisão.
5. **Para o techlead:** o PLANO §12 ainda fala em chave `service_role`. O nome vigente é `secret` (`SUPABASE_SECRET_KEY`).
6. **Para o lead-seguranca:** a proteção contra senha vazada só existe no Supabase Pro. O Auth limita 30 cadastros por 5 min por
   IP, o que afeta turmas atrás do mesmo NAT.
7. Riscos menores:
   - `pnpm typecheck` exige `.env.local` válido no local, porque o `next typegen` carrega o `next.config.ts`. No CI a env fictícia já cobre isso.
   - O suporte do Dependabot ao lockfile do pnpm 12 (formato v9.0) não foi verificado.
   - TS 7 e ESLint 10 ficam adiados até o ecossistema de plugins aceitar essas versões.
- **Aplicado em ambiente real: nada.** Nenhum commit, push, deploy, conta ou recurso criado. Só `git init` local e instalação local
  de dependências e dos browsers do Playwright (cache do usuário).
