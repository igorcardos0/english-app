import { expect, type BrowserContext, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";

import { PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

type Credentials = { email: string; password: string };

/**
 * Converte uma sessão do Supabase nos cookies que o app espera (`@supabase/ssr`, mesmo formato e mesmo fatiamento
 * do servidor). Evita o login pela UI fora dos testes do próprio login: o aluno nasce com a sessão do cadastro.
 */
export async function sessionCookies(session: Session, origin: string) {
  const jar = new Map<string, string>();
  const client = createServerClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (cookies) => {
        for (const { name, value } of cookies) {
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
      },
    },
  });
  const { error } = await client.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  expect(error, "sessão de teste aceita pelo Auth local").toBeNull();
  expect(jar.size, "cookie de sessão gerado").toBeGreaterThan(0);
  const url = new URL(origin);
  return [...jar].map(([name, value]) => ({
    name,
    value,
    domain: url.hostname,
    path: "/",
    httpOnly: false,
    secure: url.protocol === "https:",
    sameSite: "Lax" as const,
  }));
}

/** Põe a sessão no contexto do navegador (equivale a ter feito login nesse aparelho). */
export async function authenticate(context: BrowserContext, session: Session, origin: string) {
  await context.addCookies(await sessionCookies(session, origin));
}

/** Preenche e envia o formulário de `/entrar` (auth.md › Entrar). */
export async function fillSignIn(page: Page, user: Credentials) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
}

/** Login pela UI até o Início (aluno com onboarding concluído). */
export async function loginViaUi(page: Page, user: Credentials) {
  await fillSignIn(page, user);
  await expect(page).toHaveURL(/\/inicio$/, { timeout: 30_000 });
}
