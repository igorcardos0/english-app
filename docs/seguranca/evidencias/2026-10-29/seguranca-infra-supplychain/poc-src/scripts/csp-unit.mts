// Testes unitários (node, type stripping) das invariantes de buildCsp — mesmos asserts sugeridos para o Vitest do projeto.
import assert from 'node:assert/strict';
import { buildCsp, supabaseOrigins } from '../src/lib/security/headers.ts';

const prod = { isDev: false, supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', siteUrl: 'https://bitenglish.example' };
const dyn = buildCsp({ ...prod, nonce: 'TESTNONCE' });
const stat = buildCsp(prod);
const dev = buildCsp({ isDev: true, supabaseUrl: 'http://127.0.0.1:54321', siteUrl: 'http://localhost:3000', nonce: 'N' });
const ts = buildCsp({ ...prod, nonce: 'N', turnstile: true });
const results: Array<[string, () => void]> = [
  ['prod dinâmica sem unsafe-eval/unsafe-inline em script-src', () => { const s = dyn.split('; ').find((d) => d.startsWith('script-src'))!; assert.ok(!s.includes('unsafe-eval') && !s.includes('unsafe-inline')); assert.ok(s.includes("'strict-dynamic'") && s.includes("'nonce-TESTNONCE'")); }],
  ['prod estática sem unsafe-eval', () => assert.ok(!stat.includes('unsafe-eval'))],
  ['connect-src exato https+wss do projeto, sem curinga', () => { assert.ok(dyn.includes("connect-src 'self' https://abcdefghijklmnopqrst.supabase.co wss://abcdefghijklmnopqrst.supabase.co;")); assert.ok(!dyn.includes('*')); }],
  ['diretivas obrigatórias presentes', () => ['object-src \'none\'', "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", "worker-src 'self'", "manifest-src 'self'", "font-src 'self'", 'img-src', 'upgrade-insecure-requests'].forEach((d) => assert.ok(dyn.includes(d), d))],
  ['dev tem unsafe-eval e HMR ws, sem upgrade-insecure-requests', () => { assert.ok(dev.includes("'unsafe-eval'") && dev.includes('ws://localhost:3000') && !dev.includes('upgrade-insecure-requests')); }],
  ['Turnstile só quando pedido', () => { assert.ok(ts.includes('frame-src https://challenges.cloudflare.com')); assert.ok(dyn.includes("frame-src 'none'")); }],
  ['curinga na URL do Supabase recusado', () => assert.throws(() => supabaseOrigins('https://*.supabase.co', false))],
  ['URL com caminho recusada', () => assert.throws(() => supabaseOrigins('https://x.supabase.co/rest/v1', false))],
  ['http fora de loopback recusado em produção', () => assert.throws(() => supabaseOrigins('http://x.supabase.co', false))],
  ['http loopback aceito (CI/local)', () => assert.equal(supabaseOrigins('http://127.0.0.1:54321', false).ws, 'ws://127.0.0.1:54321')],
];
let fail = 0;
for (const [name, fn] of results) { try { fn(); console.log(`ok   - ${name}`); } catch (e) { fail++; console.log(`FAIL - ${name}: ${(e as Error).message}`); } }
console.log(`\n${results.length - fail}/${results.length} passaram`);
console.log('\nCSP prod dinâmica:', dyn);
console.log('CSP prod estática:', stat);
console.log('CSP dev:', dev);
console.log('CSP prod rota de auth com Turnstile:', ts);
process.exit(fail ? 1 : 0);
