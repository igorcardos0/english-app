/**
 * Ambiente dos E2E. O `playwright.config.ts` carrega o `.env.local` fora do CI; no CI, as variáveis vêm do workflow.
 * Nenhum valor de chave é impresso: só se sabe se ela existe e se é fictícia.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
export const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SECRET_KEY = process.env.SUPABASE_SECRET_KEY ?? "";
export const CRON_SECRET = process.env.CRON_SECRET ?? "";
/** Contêiner do Postgres local (fallback de `promoteToAdmin` e do preparo da revisão espaçada). */
export const DB_CONTAINER = process.env.SUPABASE_DB_CONTAINER ?? "supabase_db_english-app";
/** Mailpit/Inbucket do Supabase local (`supabase/config.toml` › `[inbucket]`, porta 54324 + deslocamento do projeto). */
export const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:55324";

const isReal = (key: string) => key !== "" && !key.includes("EXAMPLE");

export const HAS_LOCAL_SUPABASE = isReal(PUBLISHABLE_KEY);
export const HAS_SECRET_KEY = isReal(SECRET_KEY);

export const SKIP_REASON =
  "Precisa do Supabase local com as chaves reais: rode `pnpm db:start` e deixe o `.env.local` na raiz " +
  "(o playwright.config.ts o carrega sozinho fora do CI).";

/** Versão dos termos aceita no cadastro (src/lib/legal/types.ts › TERMS_VERSION). */
export const TERMS_VERSION = "2026-10";
