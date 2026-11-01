// Stub LOCAL (127.0.0.1:54321) do endpoint de Auth, só para exercitar o setAll do @supabase/ssr na PoC.
import http from 'node:http';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const sub = '00000000-0000-0000-0000-000000000000';
const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', exp, session_id: 'example' })}.ZXhhbXBsZS1ub3QtYS1zaWc`;
const user = { id: sub, aud: 'authenticated', role: 'authenticated', email: 'aluno@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
http.createServer((req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  console.log(req.method, req.url);
  if (req.url.startsWith('/auth/v1/token')) return send(200, { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'example-not-a-secret-new', user });
  if (req.url.startsWith('/auth/v1/user')) return send(200, user);
  if (req.url.includes('jwks')) return send(200, { keys: [] });
  send(404, { message: 'not found' });
}).listen(3207, '127.0.0.1');
