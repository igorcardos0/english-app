import { handleTutorPost } from "@/lib/ai/tutor";

/**
 * POST /api/ai/tutor — tutor de IA atrás de flag (ADR-007). Lógica e ordem das checagens em `src/lib/ai/tutor.ts`.
 * Este arquivo não importa o SDK da Anthropic: com a flag desligada a resposta é 404 sem requisição de saída.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return handleTutorPost(request);
}
