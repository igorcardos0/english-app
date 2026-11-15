# Runbook — colocar o BitEnglish no ar e operar

Ordem única para o dono do projeto. Nada aqui foi executado pelo time: cada passo usa as **suas** contas.
Detalhes e limites: [`vercel-supabase.md`](./vercel-supabase.md) · variáveis: [`env.md`](./env.md) · e-mail: [`smtp.md`](./smtp.md).

## 1. GitHub (≈ 5 min)
1. Crie um repositório **privado** (D-A11) e envie o código:
   ```bash
   git remote add origin git@github.com:<voce>/bitenglish.git
   git push -u origin main
   ```
2. Em Settings › Secrets › Actions, crie `SUPABASE_DB_URL` (passo 2.5) para o backup semanal (`.github/workflows/backup.yml`).
3. Rode uma vez Actions › **E2E com banco** › Run workflow para confirmar a suíte no runner.

## 2. Supabase (≈ 15 min)
1. Crie o projeto `bitenglish-prod` na região **São Paulo (`sa-east-1`)**. Guarde a senha do banco no gerenciador de senhas.
2. Aplique o schema e o conteúdo a partir da sua máquina (`SUPABASE_DB_URL` = connection string do item 5):
   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <ref>
   pnpm exec supabase db push               # só as migrations (NÃO use --include-seed)
   psql "$SUPABASE_DB_URL" -f supabase/seed/content.sql   # as 600 palavras; idempotente
   ```
   Nunca carregue `supabase/seed.sql` em produção: ele cria as contas de teste locais.
3. Configure Auth (Authentication):
   - deixe **Confirm email** desligado (D-A2);
   - senha mínima 8;
   - Site URL = `https://<seu-dominio>`;
   - Redirect URLs = `https://<seu-dominio>/**` e `https://*-<voce>.vercel.app/**`.
4. Habilite o MFA TOTP (Authentication › MFA), que o admin usa (D-A3).
5. Copie da tela Connect:
   - URL;
   - publishable key;
   - secret key;
   - a connection string do **pooler em modo sessão** (para `SUPABASE_DB_URL`).

## 3. Segredos que você gera (uma vez)
Gere cada valor abaixo e cole direto no painel da Vercel. Não cole em chat nem em log.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```
Esse comando gera o `CRON_SECRET`.

```bash
pnpm exec web-push generate-vapid-keys
```
Esse comando gera `NEXT_PUBLIC_VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`.

O `VAPID_SUBJECT` é `mailto:<seu-email>`.

## 4. Vercel (≈ 10 min)
1. Importe o repositório (framework Next.js) e confira a região **`gru1`** (já está em `vercel.json`).
2. Cadastre as variáveis de `env.md`:
   - nº 1–8;
   - `AI_TUTOR_ENABLED=false`;
   - `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED=false`, até haver SMTP;
   - `CSP_MODE=enforce`;
   - `NEXT_PUBLIC_SITE_URL` sem barra final.
3. Faça o deploy. O cron diário `/api/cron/streak-reminder` (22:00 UTC = 19:00 em Brasília) é registrado sozinho.
   Para testar, abra Settings › Cron Jobs › Run.
4. Domínio (opcional): em Settings › Domains. Depois atualize `NEXT_PUBLIC_SITE_URL` e as URLs do Auth (passo 2.3).

## 5. Primeiro acesso e operação
1. **Primeiro admin:**
   - cadastre-se no app com o seu e-mail;
   - rode o script de promoção, que fica registrado na auditoria:
     ```bash
     psql "$SUPABASE_DB_URL" -v email='voce@exemplo.com' -f supabase/scripts/promote-admin.sql
     ```
   - saia e entre de novo, vá em Perfil › Configurações › Admin e cadastre o app autenticador.
2. **Backup:**
   - roda toda segunda-feira (artefato com retenção de 30 dias);
   - para restaurar num projeto novo: `pg_restore --no-owner --clean --if-exists -d "$NOVO_DB_URL" bitenglish-<data>.dump`.
3. **Rotina semanal:**
   - confira o uso no painel da Vercel e do Supabase;
   - ≥ 80 % de alguma cota → plano pago (`vercel-supabase.md` §7);
   - o Supabase Free pausa o projeto depois de 7 dias sem acesso: o cron diário mantém o projeto ativo.
4. **Recuperação de senha:** depois de configurar o SMTP próprio (`smtp.md` §6), ligue `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED=true` e faça um novo deploy.
5. **Tutor de IA:**
   - só depois de decidir o custo: `ANTHROPIC_API_KEY` + `AI_TUTOR_ENABLED=true`;
   - antes, guarde o histórico da conversa no servidor (o risco está em `threat-model.md`).

## 6. Desenvolvimento local
```bash
pnpm install
pnpm db:start        # Docker precisa estar aberto
pnpm db:reset        # migrations + conteúdo + seed
pnpm dev             # http://localhost:3000
pnpm verify          # formato, lint, tipos, testes e build
pnpm db:test         # testes pgTAP
pnpm test:e2e        # Playwright (sobe build de produção na porta 3100)
pnpm db:stop
```
O `.env.local` sai de `pnpm exec supabase status -o env` e de `.env.example`.
