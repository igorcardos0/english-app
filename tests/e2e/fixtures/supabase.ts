import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";

import { expect } from "@playwright/test";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

import { DB_CONTAINER, PUBLISHABLE_KEY, SECRET_KEY, SUPABASE_URL, TERMS_VERSION } from "./env";

/**
 * Acesso ao Supabase LOCAL para preparar dados de teste. Contas só com e-mail `*@bitenglish.test` e senha aleatória
 * gerada a cada execução (nenhuma credencial fixa no código). A secret key só é usada em fixtures (promover admin,
 * limpar fatores MFA e usuários), nunca pelo app em nome do aluno.
 */
export type Student = {
  id: string;
  email: string;
  password: string;
  name: string;
  /** Cliente com a sessão do aluno (RLS do próprio aluno). */
  client: SupabaseClient;
  /** Sessão devolvida pelo cadastro (D-A2: confirmação de e-mail desligada) — vira cookie no navegador. */
  session: Session;
};

export type Admin = Student & { factorId: string; totpSecret: string };

const clientOptions = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export const anonClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, clientOptions);
export const secretClient = () => createClient(SUPABASE_URL, SECRET_KEY, clientOptions);

/** Sufixo aleatório curto (só letras minúsculas e dígitos: cabe nas regras de nome de exibição). */
export const uniqueTag = (size = 6) => randomUUID().replace(/-/g, "").slice(0, size);

/** Chama uma RPC e falha o teste com o código do banco (nunca devolve dado parcial). */
export async function rpc<T>(
  client: SupabaseClient,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.code ?? ""} ${error.message}`);
  return data as T;
}

export type NewStudentOptions = {
  /** Prefixo legível do nome de exibição (2..20 caracteres no total, só letras, números e espaços). */
  label?: string;
  /** `false` deixa o onboarding por fazer (o app redireciona para /onboarding). Padrão: concluído. */
  onboarded?: boolean;
};

/** Aluno novo pelo cadastro da API local (mesmos campos que o formulário envia — modelo.md §15). */
export async function createStudent(options: NewStudentOptions = {}): Promise<Student> {
  const label = options.label ?? "Aluno";
  const tag = uniqueTag();
  const email = `e2e-${label.toLowerCase().replace(/[^a-z0-9]/g, "")}-${tag}-${Date.now()}@bitenglish.test`;
  const password = `E2e-${randomUUID()}`;
  const name = `${label.slice(0, 13)} ${tag}`;
  const client = anonClient();
  const signUp = await client.auth.signUp({
    email,
    password,
    options: { data: { terms_version: TERMS_VERSION, adult_confirmed: true } },
  });
  expect(signUp.error, `cadastro de ${label}`).toBeNull();
  const id = signUp.data.user?.id ?? "";
  const session = signUp.data.session;
  expect(session, "o cadastro devolve sessão (D-A2)").not.toBeNull();
  if (options.onboarded !== false) {
    // O que o app grava no fim do onboarding (onboarding-flow.tsx): nome e `onboarded_at`.
    const onboarding = await client
      .from("profiles")
      .update({ display_name: name, onboarded_at: new Date().toISOString() })
      .eq("id", id);
    expect(onboarding.error, `onboarding de ${label}`).toBeNull();
  }
  return { id, email, password, name, client, session: session as Session };
}

/** Executa SQL como `postgres` no contêiner do banco local e devolve as linhas (`-At`, separador `|`). */
export function sql(query: string): string {
  return execFileSync(
    "docker",
    ["exec", DB_CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt", "-c", query],
    { encoding: "utf8" },
  ).trim();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function assertUuid(value: string): string {
  expect(value, "uuid").toMatch(UUID);
  return value;
}

/**
 * Promove a admin (contrato social §6). Caminho do contrato: secret key → `profiles.update`. No banco local a
 * `service_role` não tem UPDATE em `profiles` (42501, pendência #1 do O3-FE-03 para o lead-dados); nesse caso usa o
 * `psql` do contêiner como `postgres` (o trigger permite quando `auth.uid()` é nulo).
 */
export async function promoteToAdmin(userId: string): Promise<void> {
  assertUuid(userId);
  const viaApi = await secretClient().from("profiles").update({ role: "admin" }).eq("id", userId);
  if (!viaApi.error) return;
  expect(viaApi.error.code, viaApi.error.message).toBe("42501");
  expect(sql(`update public.profiles set role = 'admin' where id = '${userId}' returning id`)).toBe(
    userId,
  );
}

/** RFC 6238 (TOTP SHA-1, 30 s, 6 dígitos) — modelo.md §15.4. */
export function totp(secretBase32: string, now = Date.now()): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretBase32.replace(/[\s=]/g, "").toUpperCase()) {
    const value = alphabet.indexOf(ch);
    if (value < 0) continue;
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const hmac = createHmac("sha1", bytes).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

/**
 * Admin com aal2 pela API (modelo.md §15.4): aluno novo → promovido → `mfa.enroll` (TOTP) → `challengeAndVerify`.
 * A sessão devolvida já é aal2 e é a mesma linha de `auth.sessions` que `is_admin()` confere.
 */
export async function createAdmin(label = "Gestor"): Promise<Admin> {
  const student = await createStudent({ label });
  await promoteToAdmin(student.id);
  const enroll = await student.client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `e2e-${uniqueTag()}`,
  });
  expect(enroll.error, "mfa.enroll").toBeNull();
  const factorId = enroll.data?.id ?? "";
  const totpSecret = enroll.data?.type === "totp" ? enroll.data.totp.secret : "";
  const verify = await student.client.auth.mfa.challengeAndVerify({
    factorId,
    code: totp(totpSecret),
  });
  expect(verify.error, "mfa.challengeAndVerify").toBeNull();
  const { data } = await student.client.auth.getSession();
  expect(data.session, "sessão aal2").not.toBeNull();
  const aal = await student.client.auth.mfa.getAuthenticatorAssuranceLevel();
  expect(aal.data?.currentLevel, "sessão aal2").toBe("aal2");
  return { ...student, session: data.session as Session, factorId, totpSecret };
}

/** Remove fatores MFA e o usuário (Admin API). Falha alta: sobra de dados tem que aparecer, não ficar escondida. */
export async function deleteUser(userId: string): Promise<void> {
  const admin = secretClient();
  const factors = await admin.auth.admin.mfa.listFactors({ userId });
  for (const factor of factors.data?.factors ?? []) {
    const removed = await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    expect(removed.error, "remoção do fator MFA").toBeNull();
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  // Conta já excluída pelo próprio teste (fluxo de exclusão de conta): nada a limpar.
  if (error && error.status === 404) return;
  expect(error, `remoção do usuário de teste ${userId}`).toBeNull();
}
