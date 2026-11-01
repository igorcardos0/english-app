// Procura segredos de servidor no bundle do cliente (.next/static). Sai com 1 se achar.
// Uso: node check-client-bundle.mjs <dir> ; sentinelas via env CANARY_VALUES (separadas por vírgula).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.env.BUNDLE_DIR ?? process.argv[2] ?? '.next/static';
const canaries = (process.env.CANARY_VALUES ?? '').split(',').map((s) => s.trim()).filter((s) => s.length >= 12);
const patterns = [
  ['supabase-secret-key', /sb_secret_[A-Za-z0-9_-]{8,}/g],
  ['anthropic-api-key', /sk-ant-[A-Za-z0-9_-]{16,}/g],
  ['private-key-pem', /-----BEGIN (?:EC |RSA )?PRIVATE KEY-----/g],
];
const jwtRe = /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
const names = /\b(SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|CRON_SECRET|VAPID_PRIVATE_KEY|ANTHROPIC_API_KEY)\b/g;

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(m?js|css|json|html|txt|map)$/.test(entry)) files.push(p);
  }
})(root);

let failures = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const [label, re] of patterns) {
    for (const m of text.matchAll(re)) {
      failures++;
      console.log(`::error file=${file}::${label} encontrado (${m[0].slice(0, 12)}…)`);
    }
  }
  for (const m of text.matchAll(jwtRe)) {
    try {
      const payload = JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url').toString('utf8'));
      if (payload.role === 'service_role') {
        failures++;
        console.log(`::error file=${file}::JWT legado com role=service_role no bundle`);
      }
    } catch {
      /* não é JWT válido */
    }
  }
  for (const c of canaries) {
    if (text.includes(c)) {
      failures++;
      console.log(`::error file=${file}::valor sentinela de segredo de servidor encontrado no bundle`);
    }
  }
  for (const m of text.matchAll(names)) console.log(`::warning file=${file}::nome de variável de servidor no bundle: ${m[1]}`);
}
console.log(`arquivos verificados: ${files.length}; falhas: ${failures}`);
process.exit(failures > 0 ? 1 : 0);
