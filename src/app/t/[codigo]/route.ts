import { NextResponse, type NextRequest } from "next/server";

import { getSessionUser } from "@/lib/auth/dal";
import { parseInviteCodeStrict } from "@/lib/classes/code";

/**
 * Deep link de convite `/t/<código>` (navegacao.md §7). Não exige sessão: valida o formato com a mesma normalização de
 * `join_class_by_code` ("raio7k2" → RAIO-7K2) e redireciona — logado: `/turma/entrar?codigo=<normalizado>`;
 * deslogado (quem recebe o convite quase sempre é novo): `/cadastrar?codigo=<normalizado>`, que leva o código até o
 * passo Turma do onboarding. Código malformado → mesmo destino sem parâmetro (nunca ecoa o valor). Nada entra na
 * turma sozinho: o aluno confirma no botão.
 * Sem cache compartilhado (o destino depende da sessão de quem abre) e fora do índice (`Disallow: /t/`).
 */
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ codigo: string }> },
): Promise<NextResponse> {
  const { codigo } = await context.params;
  let raw: string | null = null;
  try {
    raw = decodeURIComponent(codigo);
  } catch {
    raw = null;
  }
  const code = parseInviteCodeStrict(raw);
  const signedIn = (await getSessionUser()) !== null;
  const target = new URL(signedIn ? "/turma/entrar" : "/cadastrar", request.nextUrl.origin);
  if (code) target.searchParams.set("codigo", code);
  const response = NextResponse.redirect(target, 307);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
