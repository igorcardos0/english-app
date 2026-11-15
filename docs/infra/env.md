# Catálogo de variáveis de ambiente

| Versão | Data | Autor | Tarefa |
|---|---|---|---|
| 1.0 | 2026-10-29 | infra-cicd-observabilidade (lead-infra) | O0-IN-01.1 |
| 1.1 | 2026-11-01 | lead-infra | O0-IN-02: portas locais do Supabase 553xx; nova variável `CSP_MODE` (nº 11) |
| 1.2 | 2026-11-01 | lead-infra | O1-IN-03: `CSP_MODE` alinhada ao `src/lib/env.ts` (valor inválido derruba o boot, não vale `enforce`); ambiente "CI — E2E com banco" |

Fonte da verdade dos **nomes, formatos e regras** das variáveis do BitEnglish. O arquivo
[`.env.example`](../../.env.example) tem **as mesmas variáveis, na mesma ordem** desta tabela, com valores fictícios.
A validação fica em [`src/lib/env.ts`](../../src/lib/env.ts) (Zod). Como criar os projetos e onde ficam as chaves no
painel: [`docs/infra/vercel-supabase.md`](./vercel-supabase.md).

> **Regra de ouro: nunca prefixe um segredo com `NEXT_PUBLIC_`.** Tudo que começa com `NEXT_PUBLIC_` é copiado para o
> JavaScript do navegador no build e fica visível para qualquer visitante. A validação recusa `sb_secret_...` e
> `sk-ant-...` em qualquer variável `NEXT_PUBLIC_*`.

## Catálogo

Uso: **cliente** = navegador (variável embutida no bundle); **servidor** = Server Components, Server Actions, Route
Handlers e cron; **CI** = GitHub Actions (valor fictício); **Vercel** = configurada no painel do projeto.

| # | Variável | Propósito | Exemplo fictício | Onde é usada | Obrigatória? | Onde obter |
|---|---|---|---|---|---|---|
| 1 | `NEXT_PUBLIC_SUPABASE_URL` | URL da API do Supabase (Auth, banco, Realtime) | `http://127.0.0.1:55321` | cliente, servidor, CI, Vercel | **Sempre** | Local: `API_URL` na saída de `pnpm db:start` (ou `pnpm supabase status -o env`); a porta é a 55321 (ver "Portas locais do Supabase"). Nuvem: URL do projeto no painel do Supabase |
| 2 | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública do Supabase; o acesso é limitado pelas políticas RLS. Deve começar com `sb_publishable_` | `sb_publishable_EXAMPLE_not_a_real_key` | cliente, servidor, CI, Vercel | **Sempre** | Local: `PUBLISHABLE_KEY` na saída de `pnpm db:start`. Nuvem: Settings › API Keys |
| 3 | `NEXT_PUBLIC_SITE_URL` | URL pública do site, **sem barra final** (links de e-mail, redirecionamentos, metadados) | `http://localhost:3000` | cliente, servidor, CI, Vercel | **Sempre** | Local: `http://localhost:3000`. Vercel: domínio do ambiente (Preview e Production têm valores próprios) |
| 4 | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Chave pública VAPID usada pelo navegador para assinar o push (base64url, 87 caracteres) | `EXAMPLE-vapid-public-key-not-a-real-value-000…` (87 caracteres) | cliente, Vercel | Quando `VERCEL_ENV=production`; opcional em local, CI e Preview | `pnpm dlx web-push@3.6.7 generate-vapid-keys --json` (campo `publicKey`) |
| 5 | `SUPABASE_SECRET_KEY` | Chave secreta do Supabase; **ignora RLS**. Deve começar com `sb_secret_` | `sb_secret_EXAMPLE_not_a_real_key` | servidor, CI (fictícia), Vercel | **Sempre** | Local: `SECRET_KEY` na saída de `pnpm db:start`. Nuvem: Settings › API Keys |
| 6 | `CRON_SECRET` | Segredo que o Vercel Cron envia em `Authorization: Bearer …`; a rota de cron recusa quem não o tiver. Mínimo 32 caracteres | `EXAMPLE-cron-secret-not-real-0000000000` | servidor, Vercel | Quando `VERCEL_ENV=production`; opcional nos demais | Gerador aleatório: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` |
| 7 | `VAPID_PRIVATE_KEY` | Chave privada VAPID, par da nº 4 (base64url, 43 caracteres) | `EXAMPLE-vapid-private-key-not-real-00000000` | servidor, Vercel | Quando `VERCEL_ENV=production`; opcional nos demais | Mesmo comando da nº 4 (campo `privateKey`) |
| 8 | `VAPID_SUBJECT` | Contato do remetente do Web Push: `mailto:<e-mail>` ou `https:<url>` | `mailto:contato@example.com` | servidor, Vercel | Quando `VERCEL_ENV=production`; opcional nos demais | E-mail ou URL de contato do projeto |
| 9 | `AI_TUTOR_ENABLED` | Liga o tutor de IA (`"true"`/`"false"` → booleano) | `false` | servidor, Vercel | Não (padrão `false`) | Decisão de produto (ADR-007); fica `false` no MVP |
| 9b | `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED` | Mostra o formulário de recuperação de senha por e-mail | `false` | cliente e servidor, Vercel | Não (padrão `false`) | Ligar só com SMTP próprio (smtp.md §6) |
| 10 | `ANTHROPIC_API_KEY` | Chave da Claude API para o tutor de IA | *(vazio)* | servidor, Vercel | Somente se `AI_TUTOR_ENABLED=true` | Console da Anthropic (quando o tutor for ligado) |
| 11 | `CSP_MODE` | Fase do rollout da Content-Security-Policy: `enforce` envia `Content-Security-Policy`; `report-only` envia `Content-Security-Policy-Report-Only` (nada bloqueia). Ausente ou vazia vale `enforce` (padrão). **Qualquer outro valor é erro de validação e derruba o boot** (`CSP_MODE: deve ser "enforce" ou "report-only"`); a comparação diferencia maiúsculas | `enforce` | servidor, Vercel | Não (padrão `enforce`) | Matriz do threat model §6.10 e SR-FE-64: Production = `enforce` (nunca lançar em Report-Only; voltar a ele só como contingência registrada, por até 7 dias); Preview = `report-only` até o gate da Onda 4, depois `enforce`; local e CI = ausente ou `enforce` |

Regras gerais da validação:

- Valor vazio (ou só espaços) conta como **ausente** — um `.env.example` copiado sem preencher falha nas obrigatórias.
- A mensagem de erro lista **cada variável** com o motivo e **nunca imprime valores**.
- As chaves legadas do Supabase (`anon`/`service_role`, JWT `eyJ...`) são recusadas: o Supabase vai descontinuá-las
  no fim de 2026 (ver `vercel-supabase.md`).

> **`CSP_MODE` é validada por `src/lib/env.ts`** (`z.enum(["enforce", "report-only"]).default("enforce")`, com testes em
> `src/lib/env.test.ts`) desde a O1-FE-01.2. Vazia ou ausente vira `enforce`; qualquer outro valor (`report_only`,
> `Report-Only`, `monitor`...) **derruba `pnpm dev`, `build`, `start` e `typecheck`** com a mensagem acima, em vez de lançar
> no modo errado. Na Vercel, um erro de digitação no painel faz o **deploy falhar no build** (o deploy anterior continua
> no ar), e não o site subir com a CSP trocada. Consumidores: `next.config.ts` (CSP das páginas estáticas, no build) e
> `src/proxy.ts` (CSP com nonce, a cada requisição). É uma variável **de servidor**: nunca com prefixo `NEXT_PUBLIC_`.
> Valores por ambiente: [`docs/frontend/rotas.md`](../frontend/rotas.md) §5.

### Portas locais do Supabase (553xx, não 543xx)

O `supabase/config.toml` (lead-dados) sobe o Supabase local nas portas **553xx**, porque nesta máquina o Windows/Hyper-V
reserva a faixa 54288-54387 (`netsh interface ipv4 show excludedportrange protocol=tcp`) e o `supabase start` falha com
"access forbidden" nas portas padrão. Todos os arquivos do repositório que citam a URL local usam 55321.

| Serviço | Porta | Onde está definida |
|---|---|---|
| API (Kong) → `NEXT_PUBLIC_SUPABASE_URL` | **55321** | `[api] port` |
| Postgres | 55322 (`postgresql://postgres:postgres@127.0.0.1:55322/postgres`) | `[db] port` |
| Shadow DB (migrações) | 55320 | `[db] shadow_port` |
| Studio | 55323 | `[studio] port` |
| Mailpit (e-mails do Auth local) | 55324 | `[local_smtp] port` |
| Analytics | 55327 | `[analytics] port` |
| Pooler | 55329 | `[db.pooler] port` |

Se a porta da API mudar em `config.toml`, atualize `.env.example`, a linha nº 1 desta tabela, `ci.yml` e
`security.yml` (valores fictícios) e o seu `.env.local`. Em produção a URL é a do projeto na nuvem e a porta não importa.

### Variáveis definidas pela plataforma (não vão no `.env`)

| Variável | Quem define | Efeito |
|---|---|---|
| `VERCEL_ENV` | Vercel (`development`, `preview`, `production`) | Com `production`, as nº 4, 6, 7 e 8 passam a ser obrigatórias. Ausente em local e no CI |
| `CI` | GitHub Actions (`true`) | Playwright usa `forbidOnly`, 2 retries e 1 worker |
| `NEXT_TELEMETRY_DISABLED` | CI e `playwright.config.ts` (`1`) | Desliga a telemetria anônima do Next.js |

## API no código (`src/lib/env.ts`)

| Export | Uso | Observações |
|---|---|---|
| `getPublicEnv()` | Variáveis públicas (nº 1–4), no cliente ou no servidor | Lê `process.env.NEXT_PUBLIC_*` com referência estática (exigência do Next.js para embutir no bundle). Resultado em cache |
| `getServerEnv()` | Todas as variáveis (públicas + servidor), já convertidas (`AI_TUTOR_ENABLED` vira booleano) | **Lança erro se chamado no navegador.** Resultado em cache. Em produção as variáveis de servidor nem existem no bundle do cliente |
| `parsePublicEnv(source)` / `parseServerEnv(source)` | Validar um objeto qualquer (testes, scripts) | Lançam `EnvValidationError` (`.problems` = lista "VARIÁVEL: motivo") |
| `assertValidEnv(source?)` | Usado pelo `next.config.ts` | Valida tudo e lança na primeira chamada |
| Tipos `PublicEnv`, `ServerEnv`, `EnvSource` | Tipagem | — |

Exemplo:

```ts
import { getServerEnv } from "@/lib/env";

export async function GET(request: Request) {
  const { CRON_SECRET } = getServerEnv();
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 }); // falha fechada
  }
  // ...
}
```

**Fail-fast:** `next.config.ts` chama `assertValidEnv()`. Assim `pnpm dev`, `pnpm build`, `pnpm start` e
`pnpm typecheck` (que roda `next typegen`) encerram com código 1 e a lista de problemas quando a env está errada:

```text
Variáveis de ambiente inválidas:
  - NEXT_PUBLIC_SUPABASE_URL: obrigatória, mas não definida
Consulte docs/infra/env.md e .env.example.
```

O `next.config.ts` é carregado pelo TypeScript nativo do Node 24 (type stripping). Por isso `src/lib/env.ts` não pode
importar `server-only` nem usar alias `@/`, `enum` ou `namespace`. A proteção do lado do servidor é feita pelo
`getServerEnv()` (checagem de `window`) e pelo próprio Next.js, que só embute no bundle do cliente variáveis
`NEXT_PUBLIC_*`.

### Como adicionar uma variável

1. Acrescente o campo em `publicShape` ou `serverShape` em `src/lib/env.ts` (e, se pública, em `readPublicSource()`
   com referência estática `process.env.NEXT_PUBLIC_X`).
2. Escreva o teste em `src/lib/env.test.ts`.
3. Acrescente a linha nesta tabela **e** no `.env.example`, na mesma posição.
4. Se o CI precisar dela, adicione um valor fictício no `env:` de `.github/workflows/ci.yml`.
5. Cadastre-a na Vercel (Preview e/ou Production).

## Ambientes

| Ambiente | De onde vêm as variáveis | Obrigatórias | Observações |
|---|---|---|---|
| **Local** | `.env.local` (cópia do `.env.example`), lido pelo Next.js | nº 1, 2, 3, 5 | Supabase local via `pnpm db:start` (Docker, API em `http://127.0.0.1:55321`). Sem as chaves de push/cron, o código que as usar (Onda 3) deve falhar fechado. `.env.local` é ignorado pelo git |
| **CI (GitHub Actions)** | Bloco `env:` do job em `.github/workflows/ci.yml`, **somente valores fictícios** | nº 1, 2, 3, 5 | Nenhum `secrets.*`. O build não acessa o Supabase |
| **CI — E2E com banco** (manual) | `.github/workflows/e2e-db.yml`: nº 1, 2 e 5 vêm de `supabase status -o env` do Supabase **local** do runner (chaves efêmeras); a nº 3 vem do padrão do `playwright.config.ts` (`http://localhost:3100`) | nº 1, 2, 3, 5 | Nenhum `secrets.*`. Detalhes: [`ci-e2e-supabase.md`](./ci-e2e-supabase.md) |
| **Vercel Preview** | Painel da Vercel › Environment Variables › Preview (`VERCEL_ENV=preview`) | nº 1, 2, 3, 5 | Aponta para o projeto Supabase de staging. `NEXT_PUBLIC_SITE_URL` = URL estável do branch (`https://<projeto>-git-<branch>-<conta>.vercel.app`), sem fallback automático (ver `vercel-supabase.md` §2.2). Push/cron opcionais. `CSP_MODE=report-only` até o gate da Onda 4 |
| **Vercel Production** | Painel da Vercel › Environment Variables › Production (`VERCEL_ENV=production`) | nº 1–8 | Segredos marcados como *Sensitive* no painel. Tutor de IA desligado (`AI_TUTOR_ENABLED=false`). `CSP_MODE=enforce` (ou ausente) |

Segredos reais **nunca** entram no repositório, em logs, issues ou relatórios. Se uma chave vazar, gere outra no painel
(Supabase › API Keys, novo par VAPID, novo `CRON_SECRET`), atualize a Vercel e faça um novo deploy.
