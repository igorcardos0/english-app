import "server-only";

import { createClient } from "@/lib/supabase/server";

export type LevelRow = {
  id: string;
  code: string;
  position: number;
  cefr: string;
  title: string;
  published: boolean;
};
export type StageRow = {
  id: string;
  key: string;
  position: number;
  title: string;
  published: boolean;
  levelId: string;
};
export type WordRow = {
  id: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  emoji: string | null;
  published: boolean;
  openReports: number;
};
export type SentenceRow = {
  id: string;
  position: number;
  en: string;
  pt: string;
  published: boolean;
};

export async function listLevels(): Promise<LevelRow[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("levels")
    .select("id, code, position, cefr, title, published")
    .order("position");
  if (error) return null;
  return data ?? [];
}

export async function listStages(levelId: string): Promise<StageRow[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("stages")
    .select("id, key, position, title, published, level_id")
    .eq("level_id", levelId)
    .order("position");
  if (error) return null;
  return (data ?? []).map((row) => ({
    id: row.id,
    key: row.key,
    position: row.position,
    title: row.title,
    published: row.published,
    levelId: row.level_id,
  }));
}

export type StageContent = {
  stage: StageRow;
  level: LevelRow | null;
  words: WordRow[];
  sentences: SentenceRow[];
};

export async function getStageContent(stageId: string): Promise<StageContent | null | "error"> {
  const supabase = await createClient();
  const { data: stage, error } = await supabase
    .from("stages")
    .select("id, key, position, title, published, level_id")
    .eq("id", stageId)
    .maybeSingle();
  if (error) return "error";
  if (!stage) return null;

  const [level, links, sentences] = await Promise.all([
    supabase
      .from("levels")
      .select("id, code, position, cefr, title, published")
      .eq("id", stage.level_id)
      .maybeSingle(),
    supabase
      .from("stage_words")
      .select("word_id, position")
      .eq("stage_id", stageId)
      .order("position"),
    supabase
      .from("sentences")
      .select("id, position, en, pt, published")
      .eq("stage_id", stageId)
      .order("position"),
  ]);
  const wordIds = (links.data ?? []).map((row) => row.word_id);
  const [words, reports] = await Promise.all([
    wordIds.length
      ? supabase
          .from("words")
          .select("id, en, pt, part_of_speech, emoji, published")
          .in("id", wordIds)
      : Promise.resolve({
          data: [] as {
            id: string;
            en: string;
            pt: string;
            part_of_speech: string;
            emoji: string | null;
            published: boolean;
          }[],
        }),
    wordIds.length
      ? supabase
          .from("content_reports")
          .select("word_id")
          .eq("status", "open")
          .in("word_id", wordIds)
      : Promise.resolve({ data: [] as { word_id: string | null }[] }),
  ]);
  const reportCount = new Map<string, number>();
  for (const row of reports.data ?? []) {
    if (row.word_id) reportCount.set(row.word_id, (reportCount.get(row.word_id) ?? 0) + 1);
  }
  const byId = new Map((words.data ?? []).map((row) => [row.id, row]));
  return {
    stage: {
      id: stage.id,
      key: stage.key,
      position: stage.position,
      title: stage.title,
      published: stage.published,
      levelId: stage.level_id,
    },
    level: level.data ?? null,
    words: wordIds.flatMap((id) => {
      const row = byId.get(id);
      return row
        ? [
            {
              id: row.id,
              en: row.en,
              pt: row.pt,
              partOfSpeech: row.part_of_speech,
              emoji: row.emoji,
              published: row.published,
              openReports: reportCount.get(row.id) ?? 0,
            },
          ]
        : [];
    }),
    sentences: sentences.data ?? [],
  };
}

export type WordDetail = {
  id: string;
  key: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  emoji: string | null;
  exampleEn: string;
  examplePt: string;
  distractorsEn: string[];
  distractorsPt: string[];
  crosswordClue: string;
  published: boolean;
  stages: { id: string; title: string; position: number }[];
  openReports: { reason: string; details: string | null; count: number }[];
};

export async function getWord(wordId: string): Promise<WordDetail | null | "error"> {
  const supabase = await createClient();
  const { data: word, error } = await supabase
    .from("words")
    .select(
      "id, key, en, pt, part_of_speech, emoji, example_en, example_pt, distractors_en, distractors_pt, crossword_clue, published",
    )
    .eq("id", wordId)
    .maybeSingle();
  if (error) return "error";
  if (!word) return null;
  const [links, reports] = await Promise.all([
    supabase.from("stage_words").select("stage_id").eq("word_id", wordId),
    supabase
      .from("content_reports")
      .select("reason, details")
      .eq("status", "open")
      .eq("word_id", wordId),
  ]);
  const stageIds = (links.data ?? []).map((row) => row.stage_id);
  const { data: stages } = stageIds.length
    ? await supabase.from("stages").select("id, title, position").in("id", stageIds)
    : { data: [] as { id: string; title: string; position: number }[] };
  const grouped = new Map<string, { reason: string; details: string | null; count: number }>();
  for (const row of reports.data ?? []) {
    const entry = grouped.get(row.reason) ?? { reason: row.reason, details: row.details, count: 0 };
    entry.count += 1;
    grouped.set(row.reason, entry);
  }
  return {
    id: word.id,
    key: word.key,
    en: word.en,
    pt: word.pt,
    partOfSpeech: word.part_of_speech,
    emoji: word.emoji,
    exampleEn: word.example_en,
    examplePt: word.example_pt,
    distractorsEn: word.distractors_en,
    distractorsPt: word.distractors_pt,
    crosswordClue: word.crossword_clue,
    published: word.published,
    stages: stages ?? [],
    openReports: [...grouped.values()],
  };
}

export type ContentReportGroup = {
  key: string;
  ids: string[];
  wordId: string | null;
  label: string;
  reason: string;
  details: string[];
  gameName: string | null;
  count: number;
  firstAt: string;
  lastAt: string;
  status: string;
  resolutionNote: string | null;
};

/** Fila de erros reportados, agrupada por (alvo, motivo). Nunca expõe quem reportou (só a contagem). */
export async function listContentReportGroups(
  status: "open" | "closed",
): Promise<ContentReportGroup[] | null> {
  const supabase = await createClient();
  let query = supabase
    .from("content_reports")
    .select(
      "id, word_id, sentence_id, stage_id, game_type, reason, details, status, created_at, resolution_note",
    )
    .order("created_at", { ascending: status === "open" })
    .limit(500);
  query =
    status === "open" ? query.eq("status", "open") : query.in("status", ["resolved", "dismissed"]);
  const { data, error } = await query;
  if (error) return null;
  const rows = data ?? [];

  const wordIds = [...new Set(rows.map((r) => r.word_id).filter((v): v is string => !!v))];
  const sentenceIds = [...new Set(rows.map((r) => r.sentence_id).filter((v): v is string => !!v))];
  const stageIds = [...new Set(rows.map((r) => r.stage_id).filter((v): v is string => !!v))];
  const [words, sentences, stages, games] = await Promise.all([
    wordIds.length
      ? supabase.from("words").select("id, en, pt").in("id", wordIds)
      : Promise.resolve({ data: [] as { id: string; en: string; pt: string }[] }),
    sentenceIds.length
      ? supabase.from("sentences").select("id, en").in("id", sentenceIds)
      : Promise.resolve({ data: [] as { id: string; en: string }[] }),
    stageIds.length
      ? supabase.from("stages").select("id, title").in("id", stageIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    supabase.from("game_types").select("code, name_pt"),
  ]);
  const wordMap = new Map((words.data ?? []).map((w) => [w.id, `${w.en} — ${w.pt}`]));
  const sentenceMap = new Map((sentences.data ?? []).map((s) => [s.id, s.en]));
  const stageMap = new Map((stages.data ?? []).map((s) => [s.id, s.title]));
  const gameMap = new Map((games.data ?? []).map((g) => [g.code, g.name_pt]));

  const groups = new Map<string, ContentReportGroup>();
  for (const row of rows) {
    const target = row.word_id ?? row.sentence_id ?? row.stage_id ?? row.id;
    const key = `${target}:${row.reason}:${status === "open" ? "open" : row.status}`;
    const label = row.word_id
      ? (wordMap.get(row.word_id) ?? "Palavra removida")
      : row.sentence_id
        ? `Frase: ${sentenceMap.get(row.sentence_id) ?? "removida"}`
        : row.stage_id
          ? `Etapa: ${stageMap.get(row.stage_id) ?? "removida"}`
          : "Conteúdo removido";
    const group = groups.get(key) ?? {
      key,
      ids: [],
      wordId: row.word_id,
      label,
      reason: row.reason,
      details: [],
      gameName: row.game_type ? (gameMap.get(row.game_type) ?? row.game_type) : null,
      count: 0,
      firstAt: row.created_at,
      lastAt: row.created_at,
      status: row.status,
      resolutionNote: row.resolution_note,
    };
    group.ids.push(row.id);
    group.count += 1;
    if (row.details && group.details.length < 5) group.details.push(row.details);
    if (row.created_at < group.firstAt) group.firstAt = row.created_at;
    if (row.created_at > group.lastAt) group.lastAt = row.created_at;
    groups.set(key, group);
  }
  return [...groups.values()];
}

export async function countOpenContentReports(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("content_reports")
    .select("id", { count: "exact", head: true })
    .eq("status", "open");
  return count ?? 0;
}

export type StageCompat = { compatible: string[]; missing: string[]; total: number } | null;

/**
 * Jogos compatíveis da etapa (`get_stage_content`: só responde para etapa publicada em nível publicado —
 * `stage_game_compat` é interna). Etapa despublicada → `null` (a tela explica).
 */
export async function getStageCompat(stageId: string): Promise<StageCompat> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_stage_content", { p_stage_id: stageId });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const gameTypes = (data as { game_types?: unknown }).game_types;
  if (!Array.isArray(gameTypes)) return null;
  const { data: games } = await supabase
    .from("game_types")
    .select("code, name_pt")
    .eq("active", true);
  const names = new Map((games ?? []).map((g) => [g.code, g.name_pt]));
  const compatible: string[] = [];
  const missing: string[] = [];
  for (const entry of gameTypes) {
    if (!entry || typeof entry !== "object") continue;
    const { code, compatible: ok } = entry as { code?: unknown; compatible?: unknown };
    if (typeof code !== "string") continue;
    (ok === true ? compatible : missing).push(names.get(code) ?? code);
  }
  return { compatible, missing, total: compatible.length + missing.length };
}

export async function getSettingsRow() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .select(
      "season_name, season_start, season_end, default_daily_goal_minutes, chat_max_per_minute, chat_max_per_day, chat_max_length, ai_tutor_enabled, updated_at",
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) return "error" as const;
  return data;
}
