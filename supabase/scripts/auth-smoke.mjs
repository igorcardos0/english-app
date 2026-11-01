#!/usr/bin/env node
// =====================================================================================
// BitEnglish · smoke do Supabase Auth LOCAL (o que o pgTAP não alcança: configuração do GoTrue/PostgREST)
//   D-A2  confirmação de e-mail desligada: o signup já devolve sessão
//   D-A8  senha mínima de 8 caracteres
//   D-A9  cadastro exige Termos + 18+ (TERMS_NOT_ACCEPTED no trigger)
//   D-A3  admin só é admin depois do TOTP: aal1 → is_admin() false; enroll + verify → aal2 → true; logout → false
//   SR-DA-50  delete_my_account com JWT real (amr de senha recente) e sem reautenticação
//   SR-DA-53  GraphQL fora da API (graphql_public não exposto)
//
// Uso (com `pnpm db:start` rodando):  node supabase/scripts/auth-smoke.mjs
// Lê NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY do ambiente; sem elas, usa `supabase status`.
// Só roda contra 127.0.0.1/localhost: cria usuários *@bitenglish.test (apagados no fim) e um fator TOTP temporário
// no admin do seed (removido no fim). Senha do admin: a do supabase/seed.sql (só vale no Supabase local).
// =====================================================================================
import { createHmac } from 'node:crypto';
import { execSync } from 'node:child_process';

const SEED_ADMIN = { email: 'admin@bitenglish.test', password: 'BitEnglish-local-2026' };

function localConfig() {
  let url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    const out = execSync('pnpm exec supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const status = JSON.parse(out.slice(out.indexOf('{')));
    url = status.API_URL;
    key = status.PUBLISHABLE_KEY || status.ANON_KEY;
  }
  const host = new URL(url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`recusado: ${host} não é local (este smoke cria usuários e fatores MFA)`);
  }
  return { url: url.replace(/\/$/, ''), key };
}

const { url: API, key: KEY } = localConfig();

async function call(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      apikey: KEY,
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

const rpc = (fn, token, body = {}) => call('POST', `/rest/v1/rpc/${fn}`, { token, body });
const login = (email, password) => call('POST', '/auth/v1/token?grant_type=password', { body: { email, password } });
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));

// RFC 6238 (TOTP SHA-1, 30 s, 6 dígitos), igual aos apps autenticadores
function totp(base32Secret, now = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of base32Secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(ch).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const h = createHmac('sha1', key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function verifyTotp(token, factorId, secret) {
  const ch = await call('POST', `/auth/v1/factors/${factorId}/challenge`, { token, body: {} });
  if (ch.status !== 200) throw new Error(`challenge falhou: ${ch.status} ${JSON.stringify(ch.json)}`);
  return call('POST', `/auth/v1/factors/${factorId}/verify`, { token, body: { challenge_id: ch.json.id, code: totp(secret) } });
}

let failures = 0;
function check(ok, label, detail = '') {
  console.log(`${ok ? 'ok    ' : 'FALHOU'} ${label}${!ok && detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

const stamp = Date.now().toString(36);
const terms = { display_name: 'Smoke Aluno', terms_version: '2026-10', adult_confirmed: true };

// ---------------------------------------------------------------- D-A8 / D-A9 / D-A2
{
  const r = await call('POST', '/auth/v1/signup', { body: { email: `smoke-weak-${stamp}@bitenglish.test`, password: 'Abc1234', data: terms } });
  check(r.status === 422 && r.json?.error_code === 'weak_password', 'D-A8 senha de 7 caracteres → 422 weak_password', `${r.status} ${JSON.stringify(r.json)}`);
}
{
  const email = `smoke-noterms-${stamp}@bitenglish.test`;
  const r = await call('POST', '/auth/v1/signup', { body: { email, password: 'Abcd1234', data: { display_name: 'Sem Termos' } } });
  check(r.status >= 400 && !r.json?.access_token, 'D-A9 cadastro sem Termos/18+ → recusado (TERMS_NOT_ACCEPTED no trigger)', `${r.status}`);
  const again = await login(email, 'Abcd1234');
  check(again.status === 400, 'D-A9 nenhum usuário criado sem Termos/18+', `${again.status}`);
}
{
  const email = `smoke-ok-${stamp}@bitenglish.test`;
  const r = await call('POST', '/auth/v1/signup', { body: { email, password: 'Abcd1234', data: terms } });
  check(r.status === 200 && typeof r.json?.access_token === 'string', 'D-A2/D-A8 senha de 8 + Termos → 200 com sessão (sem confirmar e-mail)', `${r.status} ${JSON.stringify(r.json)}`);
  check(Boolean(r.json?.user?.email_confirmed_at), 'D-A2 e-mail já confirmado no cadastro (enable_confirmations = false)');
  const token = r.json?.access_token;
  if (token) {
    const home = await rpc('get_home_summary', token);
    check(home.status === 200 && home.json?.profile?.role === 'student', 'D-A9 perfil criado como student (role do metadata ignorado)', `${home.status}`);
    const del = await rpc('delete_my_account', token);
    check(del.status === 204 || del.status === 200, 'SR-DA-50 delete_my_account com login por senha recente (amr real do GoTrue) → aceito', `${del.status} ${JSON.stringify(del.json)}`);
    const after = await login(email, 'Abcd1234');
    check(after.status === 400, 'SR-DA-50 conta excluída não faz mais login', `${after.status}`);
  }
}

// ---------------------------------------------------------------- D-A3: MFA do admin
{
  const l1 = await login(SEED_ADMIN.email, SEED_ADMIN.password);
  check(l1.status === 200, 'D-A3 login do admin do seed (aal1)', `${l1.status}`);
  const t1 = l1.json?.access_token;
  check(claims(t1).aal === 'aal1' && Boolean(claims(t1).session_id), 'D-A3 JWT inicial do admin é aal1 e traz session_id');
  const a1 = await rpc('is_admin', t1);
  check(a1.status === 200 && a1.json === false, 'D-A3 admin sem TOTP → is_admin() false', `${a1.status} ${JSON.stringify(a1.json)}`);
  const f1 = await rpc('admin_list_classes', t1);
  check(f1.status === 400 && f1.json?.message === 'FORBIDDEN', 'D-A3 admin sem TOTP → admin_list_classes FORBIDDEN', `${f1.status} ${JSON.stringify(f1.json)}`);

  const en = await call('POST', '/auth/v1/factors', { token: t1, body: { factor_type: 'totp', friendly_name: `smoke-${stamp}` } });
  check(en.status === 200 && en.json?.totp?.secret, 'D-A3 cadastro do fator TOTP (1º acesso à área Admin)', `${en.status} ${JSON.stringify(en.json)}`);
  const factorId = en.json?.id;
  const secret = en.json?.totp?.secret;
  if (factorId && secret) {
    const v = await verifyTotp(t1, factorId, secret);
    check(v.status === 200 && claims(v.json.access_token).aal === 'aal2', 'D-A3 verificação do código TOTP → JWT aal2', `${v.status} ${JSON.stringify(v.json)}`);
    const t2 = v.json?.access_token;
    const a2 = await rpc('is_admin', t2);
    check(a2.status === 200 && a2.json === true, 'D-A3 admin com aal2 e sessão viva → is_admin() true', `${a2.status} ${JSON.stringify(a2.json)}`);
    const ok2 = await rpc('admin_list_classes', t2);
    check(ok2.status === 200 && Array.isArray(ok2.json), 'D-A3 admin aal2 → admin_list_classes OK', `${ok2.status}`);

    const out = await call('POST', '/auth/v1/logout?scope=local', { token: t2 });
    check(out.status === 204, 'D-A3 logout da sessão aal2', `${out.status}`);
    const a3 = await rpc('is_admin', t2);
    check(a3.status === 200 && a3.json === false, 'SR-DA-16 mesmo JWT aal2 depois do logout → is_admin() false (sessão revogada)', `${a3.status} ${JSON.stringify(a3.json)}`);

    // limpeza: novo login (aal1) → TOTP (aal2) → remove o fator → logout
    const l2 = await login(SEED_ADMIN.email, SEED_ADMIN.password);
    const v2 = await verifyTotp(l2.json.access_token, factorId, secret);
    const rm = await call('DELETE', `/auth/v1/factors/${factorId}`, { token: v2.json?.access_token });
    check(rm.status === 200, 'limpeza: fator TOTP temporário removido do admin do seed', `${rm.status} ${JSON.stringify(rm.json)}`);
    await call('POST', '/auth/v1/logout?scope=global', { token: v2.json?.access_token });
  }
}

// ---------------------------------------------------------------- SR-DA-53 / SR-DA-02
{
  const gql = await call('POST', '/graphql/v1', { body: { query: '{ __schema { types { name } } }' } });
  check(gql.status !== 200 || gql.json?.errors, 'SR-DA-53 /graphql/v1 não responde introspecção', `${gql.status} ${JSON.stringify(gql.json)}`);
  const prof = await call('GET', '/rest/v1/', { headers: { 'accept-profile': 'graphql_public' } });
  check(prof.status === 406, 'SR-DA-53 PostgREST recusa o schema graphql_public (só public exposto)', `${prof.status} ${JSON.stringify(prof.json)}`);
  const anon = await rpc('get_home_summary', undefined);
  check(anon.status === 401 || anon.json?.code === '42501', 'SR-DA-02 anon (só a chave publicável) não executa RPC', `${anon.status} ${JSON.stringify(anon.json)}`);
}

console.log(failures === 0 ? '\nauth-smoke: tudo verde' : `\nauth-smoke: ${failures} falha(s)`);
process.exit(failures === 0 ? 0 : 1);
