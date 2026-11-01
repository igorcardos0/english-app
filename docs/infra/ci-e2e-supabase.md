# CI: como o Supabase sobe para os E2E que precisam de banco

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-11-01 | lead-infra | O1-IN-03 |

> **Escopo.** Avalia as opções para rodar os testes E2E (Playwright) contra um banco de verdade no GitHub Actions, registra
> a escolha e documenta o workflow opcional [`.github/workflows/e2e-db.yml`](../../.github/workflows/e2e-db.yml).
> Os E2E do PLANO §13 (cadastro, jogo, ranking, chat, admin, exclusão de conta) dependem de Auth, RLS, RPCs e Realtime;
> a suíte é escrita pelo lead-qa na O4-QA-01. Este documento prepara o ambiente para ela. **Nada aqui altera o CI de PR.**

## 1. Estado atual (o que roda onde)

| Onde | O que roda | Banco |
|---|---|---|
| `ci.yml` › `verify` (PR e `main`) | install, lint, format, typecheck, `pnpm test`, **`pnpm content:test`**, **`pnpm content:check --no-db`**, build | Não |
| `ci.yml` › `design` | `design:check` (tokens, contraste, marca) | Não |
| `security.yml` › `db-security` (PR, `main` e semanal) | `supabase start`, **`pnpm content:validate --db-parity`**, **`pnpm content:check`**, `supabase test db` (pgTAP), Security Advisor | Sim (Supabase local) |
| `e2e-db.yml` (**manual**) | `supabase start`, Playwright em `mobile-chromium` e `mobile-webkit` | Sim (Supabase local) |

Em negrito, o que entrou na O1-IN-03. Duas observações:

- `pnpm test:e2e` **não roda** em PR hoje. Os dois specs atuais (`smoke.spec.ts` e `shell.spec.ts`) não precisam de banco e
  rodam com a env fictícia do `playwright.config.ts`. Colocá-los no `ci.yml` exige instalar os navegadores (~1-2 min por
  execução) e é decisão do gate de QA (O4-QA-01), que também define quais E2E entram em PR.
- O `verify` usa `content:check --no-db` porque não tem banco: só V15 (palavrões, que usa `public.contains_profanity`) e V20
  (compatibilidade, que lê `game_types.min_apt`) ficam de fora. As demais regras rodam, e o `supabase/seed/content.sql`
  versionado precisa ser idêntico ao SQL gerado do pacote. O validador completo roda no `db-security`, que já tem o banco no ar.

## 2. Opções avaliadas

| # | Opção | Veredito | Motivo |
|---|---|---|---|
| A | **Supabase CLI local no runner** (`supabase start` em Docker) | **Escolhida** | Gratuita; mesmas migrations, RLS, Auth e Realtime do banco real; estado novo a cada execução; sem segredo no GitHub; já é o padrão do `db-security` |
| B | Projeto Supabase de **staging** na nuvem | Descartada para E2E | Só há 2 projetos gratuitos e o de staging pausa após 7 dias parado ([`vercel-supabase.md`](./vercel-supabase.md) §2.1 e §4.3); os testes gravariam usuários e mensagens reais num banco compartilhado; exigiria `SUPABASE_SECRET_KEY` real como secret do repositório (hoje o CI não usa nenhum); o e-mail do Auth embutido limita a 2/h. Fica reservado ao smoke de carga (O5-QA-02) |
| C | Contêiner `postgres` em `services:` do Actions | Descartada | Só o Postgres: faltam GoTrue (Auth), PostgREST e Realtime, que os fluxos usam |
| D | Mock do Supabase no E2E | Descartada | Os E2E existem para provar RLS, RPCs e Realtime (PLANO §13); com mock não provam nada disso |

## 3. Como o `e2e-db.yml` funciona

Disparo: **Actions › E2E com banco › Run workflow** (ou `gh workflow run e2e-db.yml -f project=mobile-chromium -f grep="chat"`).
Entradas: `project` (`all`, `mobile-chromium` ou `mobile-webkit`) e `grep` (filtro opcional pelo título do teste).

1. `pnpm install --frozen-lockfile` (mesmos passos de `pnpm`/Node do `ci.yml`, actions fixadas por SHA).
2. `pnpm exec supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor`: a lista de exclusões do
   `db-security`, **sem excluir o Mailpit** (os testes de recuperação de senha leem o e-mail em `http://127.0.0.1:55324`).
   Mantém Postgres, Kong, Auth, PostgREST, Realtime (chat), Storage e pg_meta. O **primeiro `start` aplica as migrations e
   carrega `supabase/seed/content.sql` e `supabase/seed.sql`** (`[db.seed] sql_paths` do `config.toml`); não é preciso `db reset`.
3. Exporta para o ambiente do job `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`,
   lidos de `supabase status -o env` (`API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`). São as chaves **locais**, efêmeras, no
   formato novo (`sb_publishable_...`, `sb_secret_...`) que o `src/lib/env.ts` exige. A chave secreta é mascarada no log.
4. `pnpm content:validate --db-parity`: confirma que o banco recém-criado tem o pacote completo (600 palavras, 60 etapas,
   360 entries de cruzadas) e que as regras de aptidão do banco batem com as do TypeScript (V21).
5. `playwright install --with-deps chromium webkit` e `pnpm test:e2e [--project=...] [--grep=...]`. O `playwright.config.ts`
   já respeita variáveis definidas no shell (precedência sobre a env fictícia), então `pnpm build` e `pnpm start` rodam com
   as chaves do passo 3. As variáveis `NEXT_PUBLIC_*` são embutidas **no build**: exportá-las depois dele não adianta.
6. Sempre: sobe o relatório HTML e os traces como artefato `playwright-report` (7 dias); em falha, imprime o estado dos
   contêineres e as últimas 80 linhas de `auth`, `rest` e `realtime`; por fim `supabase stop --no-backup`.

Permissões: `contents: read`. Nenhum `secrets.*`. As entradas do formulário passam por variáveis de ambiente, nunca
interpoladas no script (zizmor `template-injection`).

## 4. Evidência e limites do que foi verificado

Feito em 2026-11-01, **sem executar o workflow no GitHub** (o repositório ainda não tem remoto):

- `actionlint` (com shellcheck) e `zizmor --offline` limpos nos três workflows.
- Ensaio local num segundo stack (`project_id` diferente, portas 563xx, mesma versão da CLI), com o **mesmo comando de `start`**:
  33 s com as imagens já baixadas; log com as 12 migrations e `Seeding data from supabase/seed/content.sql`;
  `pnpm content:validate --db-parity` → PASS (0 erros, 36 avisos V18); `pnpm content:check` → 0.
- O trecho que lê `supabase status -o env` foi executado nesse stack: extraiu URL, publishable e secret, e
  `parseServerEnv` (`src/lib/env.ts`) aceitou os três.
- Memória do stack mínimo ocioso: ~570 MiB no total (maiores: Realtime 235 MiB, Postgres 110 MiB, pg_meta 109 MiB, Kong 94 MiB).
  Cabe com folga no runner padrão de repositório privado (2 vCPU e 7 GB, segundo a documentação do GitHub), junto de
  `next build` e dos navegadores.
- **Não medido:** o tempo total no runner (imagens baixadas do zero: Postgres 1,7 GB, Realtime 0,56 GB, pg_meta 0,57 GB,
  Kong 0,2 GB; o `db-security` já paga esse custo). Estimativa de 8 a 12 min por execução; anote o valor real na primeira rodada.

## 5. Para quem escreve os testes (lead-qa, O4-QA-01)

- O banco nasce novo a cada execução: 5 níveis, 60 etapas, 600 palavras, 300 frases publicadas e os usuários/turma de
  `supabase/seed.sql` (o admin de desenvolvimento e a turma de exemplo estão lá; as credenciais de desenvolvimento são as do
  seed, nunca de produção). O admin do seed **não tem fator TOTP**: no 1º acesso à área Admin ele precisa cadastrar um app
  autenticador e só então `is_admin()` é verdadeiro (D-A3, `docs/dados/modelo.md` §15.4). O E2E de admin precisa gerar o
  código TOTP no próprio teste.
- Cadastros de teste devem usar e-mails únicos por teste (`aluno+<timestamp>@example.com`). Com `workers: 1` no CI os testes
  rodam em série, mas compartilham o mesmo banco: nenhum teste deve depender da ordem nem do estado deixado por outro.
- D-A2: a confirmação de e-mail está **desligada** no `config.toml` e na nuvem; o `signUp` já devolve sessão. Recuperação
  de senha: o e-mail aparece no Mailpit local (`http://127.0.0.1:55324`, API em `/api/v1/messages`).
- O limite de mensagens do chat (20/min, 300/dia) e o teto de XP diário são os de produção: testes de limite devem criar
  contas novas em vez de repetir ações na mesma conta.
- O webServer do Playwright é `pnpm build && pnpm start --port 3100`: o mesmo artefato da Vercel. `NEXT_PUBLIC_SITE_URL` é
  `http://localhost:3100`.

## 6. Rodar localmente (equivalente)

```bash
pnpm db:start                   # migrations + conteúdo + seed no Supabase local (portas 553xx)
pnpm supabase status -o env     # API_URL, PUBLISHABLE_KEY, SECRET_KEY -> .env.local (README, "Rodando localmente")
pnpm exec playwright install chromium webkit
pnpm test:e2e                   # build + start na porta 3100; use --project=mobile-chromium para um só
pnpm db:reset                   # volta o banco ao estado inicial entre rodadas, se precisar
```

## 7. Ligar em PR depois (decisão da O4, não agora)

Para rodar em PR, acrescente ao `on:` do `e2e-db.yml`:

```yaml
  pull_request:
    paths: ["src/**", "supabase/**", "content/**", "tests/e2e/**", "playwright.config.ts", "package.json", "pnpm-lock.yaml"]
```

Ajuste o passo "Testes E2E", que lê `inputs.project` e `inputs.grep` (vazios fora do `workflow_dispatch`): use
`${{ inputs.project || 'all' }}`. Custo: cada execução consome minutos do GitHub Actions. O plano gratuito costuma dar
2.000 min/mês para repositório privado e uso ilimitado para público (**reconfirmar** em Settings › Billing antes de
decidir). Com as outras execuções de PR, rodar o E2E com banco a cada push cabe se a suíte ficar abaixo de ~10 min; se não
couber, prefira rodar à noite (`schedule`) ou só com um rótulo no PR.

## 8. Problemas conhecidos e diagnóstico

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `supabase start` falha no runner | Imagem não baixou ou porta ocupada | Ver o passo de logs (só em falha); as portas 553xx vêm do `config.toml` e estão livres no runner |
| `Variáveis de ambiente inválidas` no `pnpm build` | O passo de exportação falhou ou rodou depois do build | Conferir o passo "Exportar URL e chaves"; a ordem importa (§3, item 5) |
| `content:validate` pede `psql` | Sem `psql` no PATH | O validador cai para `docker exec -i supabase_db_english-app psql`; o `project_id` do `config.toml` precisa continuar `english-app` |
| Teste de Realtime não recebe mensagem | Serviço `realtime` excluído por engano | Não adicione `realtime` ao `-x` |
| WebKit falha ao abrir | Dependências do sistema | O passo usa `--with-deps`; em máquina local rode `pnpm exec playwright install --with-deps webkit` |
