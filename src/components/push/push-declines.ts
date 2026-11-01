/**
 * Recusas do lembrete por aparelho (pwa.md › Política de exibição: "recusou 2 vezes na etapa própria" para de oferecer).
 * `localStorage` "bt-push-declined" = `{ count, at }`; nunca guarda token nem endpoint. Toda leitura/escrita em try/catch.
 */
export const PUSH_DECLINE_KEY = "bt-push-declined";

export type PushDeclines = { count: number; at: string | null };

export function readPushDeclines(): PushDeclines {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PUSH_DECLINE_KEY) ?? "null") as {
      count?: unknown;
      at?: unknown;
    } | null;
    return {
      count: typeof parsed?.count === "number" ? parsed.count : 0,
      at: typeof parsed?.at === "string" ? parsed.at : null,
    };
  } catch {
    return { count: 0, at: null };
  }
}

export function rememberPushDeclined(): void {
  try {
    const previous = readPushDeclines();
    window.localStorage.setItem(
      PUSH_DECLINE_KEY,
      JSON.stringify({ count: previous.count + 1, at: new Date().toISOString() }),
    );
  } catch {
    // modo privado / armazenamento bloqueado: só não lembra a recusa
  }
}
