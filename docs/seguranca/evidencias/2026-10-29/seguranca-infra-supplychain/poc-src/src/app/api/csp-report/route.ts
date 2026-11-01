// Coletor de violações de CSP (fase Report-Only) — sem serviço pago, só log estruturado e limitado.
// Limites: corpo <= 8 KiB, só content-types de relatório, campos truncados, amostragem simples por instância.
const MAX_BYTES = 8 * 1024;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
let windowStart = 0;
let count = 0;

export async function POST(request: Request) {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('application/csp-report') && !type.startsWith('application/reports+json')) {
    return new Response(null, { status: 415 });
  }
  const len = Number(request.headers.get('content-length') ?? '0');
  if (len > MAX_BYTES) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > MAX_BYTES) return new Response(null, { status: 413 });

  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    count = 0;
  }
  if (++count > MAX_PER_WINDOW) return new Response(null, { status: 204 }); // descarta excesso em silêncio

  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    const r = ((parsed['csp-report'] ?? parsed) as Record<string, unknown>) ?? {};
    const pick = (k: string) => String(r[k] ?? '').slice(0, 200);
    // Sem IP, sem cookies, sem query string do documento (pode conter dados pessoais).
    console.warn('[csp-violation]', JSON.stringify({
      directive: pick('violated-directive') || pick('effectiveDirective'),
      blocked: pick('blocked-uri').split('?')[0],
      document: pick('document-uri').split('?')[0],
    }));
  } catch {
    return new Response(null, { status: 400 });
  }
  return new Response(null, { status: 204 });
}
