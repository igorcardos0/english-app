# Relatório O1-IN-03 — Scripts de conteúdo, CI e alinhamentos

STATUS: **APROVADO_COM_RESSALVAS**
Tarefa: O1-IN-03 | Lead: lead-infra | Tipo: CORRECAO (feita pelo lead, sem subagentes) | Data: 2026-11-01 | Nenhum commit, push ou deploy.

As ressalvas: o workflow manual `e2e-db.yml` nunca rodou no GitHub (não há remoto); foi validado por actionlint, zizmor e por um ensaio
local de cada comando (seção 3). Os pontos 1 e 2 do briefing têm uma escolha de desenho explicada na seção 2.

## Delegações
Nenhuma (CORRECAO, PROTOCOLO §4).

## 1. O que foi feito

| # | Item | Resultado |
|---|---|---|
| 1 | `package.json`: scripts `content:validate`, `content:import`, `content:check`, `content:test` | Comandos exatos de `docs/dados/conteudo.md` §2. `content:validate` sem `--final` (é o padrão) para aceitar `pnpm content:validate --draft`/`--db-parity`. Só a seção `scripts` mudou |
| 2 | `ci.yml`: `content:check` e `content:test` | No job `verify`, depois dos testes unitários: `pnpm content:test` e `pnpm content:check --no-db` (o job não tem banco). O validador **completo** (`content:validate --db-parity` e `content:check` sem `--no-db`) entrou no job `db-security` de `security.yml`, logo após `supabase start`, onde o banco já está no ar (custo ~15 s, sem contêiner extra) |
| 3 | `docs/infra/env.md` v1.2: `CSP_MODE` | Linha nº 11 e nota reescritas: ausente/vazia = `enforce`; qualquer outro valor derruba o boot (`CSP_MODE: deve ser "enforce" ou "report-only"`), como em `src/lib/env.ts`. Removida a nota "ainda não é validada". `.env.example` (comentário de uma linha) alinhado, para manter o 1:1 com o catálogo |
| 4 | Supabase no CI para E2E com banco | Avaliação de 4 opções e decisão em `docs/infra/ci-e2e-supabase.md`. Workflow opcional `.github/workflows/e2e-db.yml`, só `workflow_dispatch`: não roda em PR e não altera o CI atual. `env.md` ganhou a linha de ambiente "CI — E2E com banco" |

## 2. Decisões do lead

- **`--no-db` no `verify`.** `content:check` sem a opção exige o banco (V15 usa `public.contains_profanity`; V20 lê `game_types.min_apt`) e sai com 2 se ele
  faltar. Subir o Supabase num segundo job custaria ~3-4 min por execução. O `--no-db` mantém o que importa para o PR: validação das regras sem banco e o
  `content.sql` idêntico ao SQL gerado do pacote. O arquivo só fica com cabeçalho `mode=final` se o autor passou pelo validador completo.
- **Validador completo no `db-security`**, e não em job novo: reaproveita o banco já levantado. Se o techlead preferir separar do pipeline de segurança, é mover
  dois passos para um job em `ci.yml` (custa a subida do Supabase).
- **E2E com banco manual.** `pnpm test:e2e` (smoke e shell, sem banco) também **não está** no `ci.yml`. Colocar E2E em PR é decisão do gate O4-QA-01 (custo de minutos e
  de instalar navegadores); o doc traz o bloco `on: pull_request` pronto (seção 7 do doc).

## 3. Evidências (rodadas por mim)

- `pnpm verify` → exit 0 (format:check, lint, typecheck, `Test Files 24 passed, Tests 347 passed`, build com 34 páginas).
- `pnpm content:check` → exit 0 (`supabase/seed/content.sql atualizado`, `package_sha256=2c137245…3193`, 60 etapas, 360 entries); `pnpm content:check --no-db` → exit 0 (aviso `V15, V20` não executadas).
- `pnpm content:test` → `tests 109, pass 109, fail 0`. `pnpm design:check` → exit 0.
- **Cópia limpa** (`git ls-files --cached --others --exclude-standard`, sem `node_modules` e sem `.env.local`): `node --test "content/lib/*.test.ts"` 109/109 e
  `node content/import.ts --check --no-db` exit 0. Achado: os testes leem `docs/dados/conteudo.md`; o arquivo precisa continuar versionado.
- **actionlint** (imagem fixada por digest, com shellcheck, 3 workflows) → exit 0. **zizmor 1.31.1 `--offline`** → `No findings to report`.
- **Ensaio local do E2E com banco** num segundo stack (`project_id` e portas 563xx, o stack de desenvolvimento não foi tocado):
  - `supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor` em 33 s, com as 12 migrations e `Seeding data from supabase/seed/content.sql`
    (confirma que o `start` já carrega o conteúdo, sem `db reset`);
  - `content:validate --db-parity` → PASS, 0 erros, 36 avisos V18; `content:check` → 0;
  - o trecho do workflow que lê `supabase status -o env` extraiu URL, publishable e secret, e `parseServerEnv` aceitou os três;
  - memória do stack ocioso ~570 MiB (7 contêineres); o stack foi parado e removido (`supabase stop --no-backup`).
- Não executado: o workflow no GitHub; tempo total no runner (estimado 8-12 min, medir na primeira rodada).

## Checklist da área (itens aplicáveis a esta tarefa)
- [x] `actionlint` limpo; actions fixadas por SHA (`upload-artifact@cf430e03… # v7.0.2`, publicada em 2026-10-07, mais de 2 semanas); `permissions:` mínimas; sem `secrets.*`.
- [x] Nada aplicado em ambiente real; sem commit/push.
- [x] `docs/infra/env.md` e `.env.example` coerentes entre si e com `src/lib/env.ts`.
- [x] Entradas do `workflow_dispatch` via variável de ambiente (sem injeção de template).
- [x] Nenhum arquivo fora do escopo alterado, com uma extensão: `.env.example` (comentário). Detalhe abaixo.

## Correções feitas pelo lead (arquivos)
- `package.json` — 4 scripts `content:*`.
- `.github/workflows/ci.yml` — passos `content:test` e `content:check --no-db` no `verify`.
- `.github/workflows/security.yml` — passo "Conteúdo - validador completo e paridade com o banco" no `db-security`.
- `.github/workflows/e2e-db.yml` — **novo**, manual.
- `docs/infra/env.md` — v1.2 (CSP_MODE, ambiente E2E com banco).
- `docs/infra/ci-e2e-supabase.md` — **novo**.
- `.env.example` — só o comentário da `CSP_MODE`.

## Contratos publicados/alterados
- `docs/infra/env.md` v1.2 (texto da `CSP_MODE`; sem variável nova). `.env.example` continua 1:1.
- Scripts npm `content:validate|import|check|test` (consumidores: lead-dados, lead-qa, CI).

## Pendências, riscos e dependências de outras áreas
- **lead-infra / techlead:** o `e2e-db.yml` precisa de uma primeira execução manual no GitHub (quando houver remoto) para medir o tempo e confirmar o download das imagens.
  Decidir na O4 se o E2E entra em PR (bloco pronto no doc).
- **README.md** (fora do escopo desta tarefa): a tabela de scripts não lista `content:*` nem cita o `e2e-db.yml`. Pedir ao dono do README ou liberar o arquivo para o lead-infra.
- **Semgrep:** `security.yml` ainda exclui `src/lib/env.test.ts`; o relatório O1-FE-01.2 diz que o placeholder VAPID foi trocado. Remover o `--exclude` depois de rodar o Semgrep sem ele (tarefa curta, não feita aqui para não ampliar o escopo).
- **lead-qa (O4-QA-01):** pontos para os E2E estão na seção 5 do doc (banco novo por execução, e-mails únicos, Mailpit na 55324, admin do seed sem TOTP: o teste de admin gera o código).
- **Validade:** a exceção do OSV (GHSA-g3hv-75wg-m249) vence em 2026-11-30; o lead-seguranca precisa ratificá-la na Onda 4 (já registrado antes).
- `content/reports/validation.json` muda `generated_at` a cada execução de `content:validate`; no CI isso fica no workspace efêmero.
