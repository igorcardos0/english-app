// Verificação em navegador real (Playwright, só http://localhost:3107) da CSP da PoC.
// Coleta eventos securitypolicyviolation e mensagens de console; confere Lottie, service worker, estilos inline e XSS bloqueado.
const { chromium, webkit } = require('X:/projects/english-app/node_modules/@playwright/test');

const BASE = process.env.BASE || 'http://localhost:3107';
const SESSION = process.env.SESSION_COOKIE; // sessão fictícia (stub local de Auth) para abrir rota protegida
const results = [];

async function run(browserType, name) {
  const browser = await browserType.launch();
  const context = await browser.newContext();
  if (SESSION) await context.addCookies([{ name: 'sb-127-auth-token', value: SESSION, url: BASE }]);
  await context.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(`${e.effectiveDirective} <- ${e.blockedURI || 'inline'}`),
    );
  });
  const page = await context.newPage();
  const consoleMsgs = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 180)}`);
  });

  const out = { browser: name };

  await page.goto(`${BASE}/`);
  await page.waitForFunction(() => document.querySelector('[data-testid=sw-status]')?.textContent !== 'sw-pendente', null, { timeout: 15000 }).catch(() => {});
  out.landing_sw = await page.textContent('[data-testid=sw-status]');
  out.landing_inlineStyle = await page.$eval('[data-testid=styled]', (el) => getComputedStyle(el).color);
  out.landing_font = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').length; });
  out.landing_violations = await page.evaluate(() => window.__csp);
  out.camera_allowed = await page.evaluate(() => (document.featurePolicy ? document.featurePolicy.allowsFeature('camera') : 'n/a'));
  out.geolocation_allowed = await page.evaluate(() => (document.featurePolicy ? document.featurePolicy.allowsFeature('geolocation') : 'n/a'));

  await page.goto(`${BASE}/inicio`);
  await page.waitForFunction(() => document.querySelector('[data-testid=lottie-status]')?.textContent !== 'carregando', null, { timeout: 15000 }).catch(() => {});
  out.inicio_lottie = await page.textContent('[data-testid=lottie-status]');
  out.inicio_lottie_svg = await page.$$eval('[data-testid=lottie] svg', (n) => n.length);
  out.inicio_inlineStyle = await page.$eval('[data-testid=styled]', (el) => getComputedStyle(el).color);
  out.inicio_violations = await page.evaluate(() => window.__csp);
  out.inicio_eval_probe = await page.textContent('[data-testid=eval-status]');

  await page.goto(`${BASE}/xss-demo`);
  await page.waitForTimeout(1500);
  out.xss_dynamic_pwned = await page.evaluate(() => ({ onerror: window.__pwned === 1, script: window.__pwned2 === 1 }));
  out.xss_dynamic_violations = await page.evaluate(() => window.__csp);


  out.console = consoleMsgs;
  results.push(out);
  await browser.close();
}

(async () => {
  await run(chromium, 'chromium');
  await run(webkit, 'webkit');
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
