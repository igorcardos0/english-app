import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

import { MESSAGE_COLUMNS, fromRow, type ChatMessage, type MessageRow } from "./types";

/**
 * Envio de mensagem com reenvio idempotente (O3-DA-03 §E, modelo.md §16). Usado pela sala (cliente de navegador).
 * - Cada bolha tem um `client_id` (uuid) gerado no aparelho e repetido em todo reenvio.
 * - O trigger do banco transforma o INSERT repetido (mesmo remetente + mesmo `client_id`) em no-op: 0 linhas, sem
 *   erro e sem contar nos limites. Corrida de 2 reenvios simultâneos → `23505` em `messages_sender_client_id_key`.
 * - Nos dois casos a mensagem já está gravada: busca a linha por `client_id` e confirma a bolha.
 */
export type SendErrorLike = { code?: string; message?: string };

export type DeliverResult =
  { ok: true; message: ChatMessage; resent: boolean } | { ok: false; error: SendErrorLike };

export const CLIENT_ID_CONSTRAINT = "messages_sender_client_id_key";

type ChatClient = Pick<SupabaseClient<Database>, "from">;

/** `23505` da UNIQUE `(sender_id, client_id)`: a mesma mensagem já foi gravada por outro reenvio. */
export function isDuplicateClientId(error: SendErrorLike | null | undefined): boolean {
  // A outra UNIQUE de `messages` é a PK (uuid gerado no banco): `23505` que não cite a PK é desta constraint.
  return error?.code === "23505" && !`${error.message ?? ""}`.includes("messages_pkey");
}

function asError(thrown: unknown): SendErrorLike {
  return { code: "", message: thrown instanceof Error ? thrown.message : String(thrown) };
}

async function findSent(
  client: ChatClient,
  clientId: string,
  senderId: string,
): Promise<DeliverResult> {
  try {
    const { data, error } = await client
      .from("messages")
      .select(MESSAGE_COLUMNS)
      .eq("client_id", clientId)
      .eq("sender_id", senderId)
      .maybeSingle();
    if (error) return { ok: false, error };
    // Gravada mas não encontrada agora (raríssimo): sai como falha de rede ("fetch failed" → `classifySendError`
    // devolve `network`), a bolha fica "Não enviada" e o próximo reenvio, com o mesmo `client_id`, tenta de novo.
    if (!data) return { ok: false, error: { code: "", message: "fetch failed" } };
    return { ok: true, message: fromRow(data as MessageRow), resent: true };
  } catch (thrown) {
    return { ok: false, error: asError(thrown) };
  }
}

export async function deliverMessage(
  client: ChatClient,
  input: { roomId: string; body: string; clientId: string; senderId: string },
): Promise<DeliverResult> {
  let data: unknown = null;
  let error: SendErrorLike | null = null;
  try {
    const result = await client
      .from("messages")
      .insert({ room_id: input.roomId, body: input.body, client_id: input.clientId })
      .select(MESSAGE_COLUMNS)
      .maybeSingle();
    data = result.data;
    error = result.error;
  } catch (thrown) {
    return { ok: false, error: asError(thrown) };
  }
  if (!error && data) return { ok: true, message: fromRow(data as MessageRow), resent: false };
  // 0 linhas sem erro (no-op do trigger) ou corrida (23505): a mensagem já estava gravada.
  if (!error || isDuplicateClientId(error)) return findSent(client, input.clientId, input.senderId);
  return { ok: false, error };
}
