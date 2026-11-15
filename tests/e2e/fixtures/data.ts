import { expect } from "@playwright/test";

import {
  loadCatalog,
  orderedStages,
  playViaApi,
  stageContent,
  type GameResult,
  type StageContent,
} from "./games";
import { assertUuid, rpc, sql, uniqueTag, type Admin, type Student } from "./supabase";

/**
 * Preparo de dados pelas RPCs do app (o mesmo caminho da UI), cada teste com os próprios dados. Onde não há RPC
 * (vencer palavras da revisão), o `psql` do contêiner local, como em `promoteToAdmin`.
 */
export type ClassRow = { id: string; name: string; invite_code: string };

/** Turma nova (admin aal2) com nome único. */
export async function createClass(admin: Admin, prefix = "Turma E2E"): Promise<ClassRow> {
  const name = `${prefix} ${uniqueTag()}`;
  const row = await rpc<ClassRow>(admin.client, "admin_create_class", {
    p_name: name,
    p_emblem_symbol: "crown",
    p_emblem_color: "full",
  });
  expect(row.invite_code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{3}$/);
  return row;
}

/** O aluno entra na turma pelo código (join_class_by_code — erros.md §3.2). */
export async function joinClass(student: Student, code: string): Promise<void> {
  const result = await rpc<{ status: string }>(student.client, "join_class_by_code", {
    p_code: code,
  });
  expect(result.status, "join_class_by_code").toBe("joined");
}

type Room = { room_id: string; kind: "general" | "class" | "direct" };

export async function generalRoomId(student: Student): Promise<string> {
  const rooms = await rpc<Room[]>(student.client, "get_my_chat_rooms");
  const general = rooms.find((room) => room.kind === "general");
  expect(general, "sala Geral").toBeDefined();
  return general!.room_id;
}

/** Mensagem do próprio aluno, como o app grava (GRANT só em `room_id, body`; o remetente vem de `auth.uid()`). */
export async function sendMessage(student: Student, roomId: string, body: string) {
  const { data, error } = await student.client
    .from("messages")
    .insert({ room_id: roomId, body })
    .select("id")
    .single();
  expect(error, "envio de mensagem").toBeNull();
  return (data as { id: string }).id;
}

/** Denúncia de mensagem (report_message) — devolve o id da denúncia. */
export async function reportMessage(reporter: Student, messageId: string): Promise<string> {
  return assertUuid(
    await rpc<string>(reporter.client, "report_message", {
      p_message_id: messageId,
      p_reason: "spam",
      p_details: "E2E: denúncia de teste",
    }),
  );
}

/** Erro de conteúdo reportado pelo aluno (RF-25). */
export async function reportContent(student: Student, wordId: string, stageId: string) {
  return assertUuid(
    await rpc<string>(student.client, "report_content", {
      p_word_id: wordId,
      p_sentence_id: null,
      p_stage_id: stageId,
      p_game_type: "quick_quiz",
      p_reason: "typo",
      p_details: "E2E: report de teste",
    }),
  );
}

/** DM entre dois alunos (get_or_create_direct_room). */
export async function directRoom(from: Student, to: Student): Promise<string> {
  return assertUuid(
    await rpc<string>(from.client, "get_or_create_direct_room", { p_other: to.id }),
  );
}

/** Conclui a 1ª etapa pela API (3 jogos sugeridos, perfeitos). */
export async function completeFirstStage(student: Student): Promise<{
  stageId: string;
  content: StageContent;
  results: GameResult[];
}> {
  const { gameTypes } = await loadCatalog(student.client);
  const [first] = await orderedStages(student.client);
  const content = await stageContent(student.client, first!.id);
  const results: GameResult[] = [];
  for (const code of content.suggested_games) {
    const { result } = await playViaApi(student.client, {
      stageId: first!.id,
      game: gameTypes.get(code)!,
      words: content.words,
    });
    expect(result.status, code).toBe("completed");
    results.push(result);
  }
  expect(results.at(-1)?.stage?.just_completed).toBe(true);
  return { stageId: first!.id, content, results };
}

export type WordProgress = { word_id: string; box: number; next_review_date: string };

export async function wordProgress(student: Student): Promise<WordProgress[]> {
  const { data, error } = await student.client
    .from("word_progress")
    .select("word_id, box, next_review_date")
    .order("word_id");
  expect(error).toBeNull();
  return data as WordProgress[];
}

/**
 * Vence as palavras do aluno (revisão hoje). Não existe RPC para isso — o tempo é o único caminho no app —, então o
 * fixture usa o `psql` do contêiner local como `postgres`, só nas linhas do próprio aluno de teste.
 */
export function makeWordsDue(userId: string, box?: number): number {
  assertUuid(userId);
  const setBox = box === undefined ? "" : `, box = ${Number(box)}`;
  const out = sql(
    `update public.word_progress set next_review_date = public.app_today()${setBox} ` +
      `where user_id = '${userId}' returning word_id`,
  );
  return out === "" ? 0 : out.split("\n").length;
}

/** Hoje no fuso do produto (gamificacao.md §2) e daqui a `days` dias, em AAAA-MM-DD. */
export function productDay(days = 0): string {
  return sql(`select (public.app_today() + ${Number(days)})::text`);
}
