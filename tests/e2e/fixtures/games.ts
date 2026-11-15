import { expect, type Locator, type Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";

import { rpc } from "./supabase";

/**
 * Dados e jogadores de partida para os E2E de estudo, revisão e teclado. As respostas certas vêm do conteúdo real da
 * etapa (`get_stage_content`), nunca do DOM escondido: o teste lê só o que o aluno vê (enunciado, opções, dica).
 */
export type Word = {
  id: string;
  en: string;
  pt: string;
  example_en: string;
  example_pt: string;
};
export type StageContent = {
  words: Word[];
  sentences: { id: string }[];
  suggested_games: string[];
  compatible_games: string[];
};
export type GameTypeRow = {
  code: string;
  min_items: number;
  max_items: number;
  min_seconds: number;
  min_seconds_per_item: number;
  uses_sentences: boolean;
};
export type Settings = {
  xp_game_base: number;
  xp_per_correct: number;
  xp_game_cap: number;
  xp_perfect_bonus: number;
  xp_daily_cap: number;
};
export type StageRow = { id: string; position: number; unlocked: boolean; completed: boolean };
export type LevelRow = { position: number; stages: StageRow[] };
export type GameResult = {
  status: "completed" | "failed" | "rejected";
  reason?: string;
  xp_awarded: number;
  xp_total: number;
  streak: { current: number; longest: number; extended: boolean };
  stage: {
    stage_id: string;
    games_completed: number;
    completed: boolean;
    just_completed: boolean;
    next_stage_id: string | null;
  } | null;
  new_achievements: { code: string; title_pt: string }[];
};

/** Slug da URL ↔ código do banco (gamificacao.md §3.2: `_` ↔ `-`, exceção `scramble` ↔ `word-scramble`). */
export const slugOf = (code: string) =>
  code === "scramble" ? "word-scramble" : code.replace(/_/g, "-");

/** Nome exibido de cada jogo (docs/design/ux/jogos/*.md). */
export const GAME_NAMES: Record<string, string> = {
  memory: "Jogo da memória",
  word_search: "Caça-palavras",
  hangman: "Forca",
  scramble: "Palavra embaralhada",
  match_pairs: "Ligar pares",
  quick_quiz: "Quiz relâmpago",
  fill_blank: "Complete a frase",
  picture_word: "Imagem → palavra",
  crossword: "Palavras cruzadas",
  sentence_order: "Ordene a frase",
  true_false: "Verdadeiro ou falso",
  type_translation: "Digite a tradução",
};

/** Jogos que o jogador de UI abaixo sabe resolver só com o que está na tela + o conteúdo da etapa. */
export const UI_PLAYABLE = [
  "quick_quiz",
  "match_pairs",
  "hangman",
  "true_false",
  "type_translation",
  "fill_blank",
  "picture_word",
] as const;

/** gamificacao.md §4: 0 se wrong ≥ 5; senão least(base + per_correct × correct, cap) + (perfeita ? bônus : 0). */
export function expectedXp(s: Settings, correct: number, items: number, wrong: number): number {
  if (wrong >= 5) return 0;
  const perfect = wrong === 0 && correct === items;
  return (
    Math.min(s.xp_game_base + s.xp_per_correct * correct, s.xp_game_cap) +
    (perfect ? s.xp_perfect_bonus : 0)
  );
}

export async function loadCatalog(client: SupabaseClient) {
  const settings = await client
    .from("settings")
    .select("xp_game_base, xp_per_correct, xp_game_cap, xp_perfect_bonus, xp_daily_cap")
    .single();
  expect(settings.error).toBeNull();
  const types = await client
    .from("game_types")
    .select("code, min_items, max_items, min_seconds, min_seconds_per_item, uses_sentences");
  expect(types.error).toBeNull();
  return {
    settings: settings.data as Settings,
    gameTypes: new Map((types.data as GameTypeRow[]).map((g) => [g.code, g])),
  };
}

/** Etapas publicadas na ordem global (níveis, depois etapas). */
export async function orderedStages(client: SupabaseClient): Promise<StageRow[]> {
  const levels = await rpc<LevelRow[]>(client, "get_study_path");
  return levels
    .slice()
    .sort((a, b) => a.position - b.position)
    .flatMap((l) => l.stages.slice().sort((a, b) => a.position - b.position));
}

export const stageContent = (client: SupabaseClient, stageId: string) =>
  rpc<StageContent>(client, "get_stage_content", { p_stage_id: stageId });

/** Duração mínima antifraude de uma partida (gamificacao.md §3.2), em ms, com folga de relógio. */
export const antifraudMinimumMs = (game: GameTypeRow, items: number) =>
  Math.ceil(Math.max(game.min_seconds, game.min_seconds_per_item * items) * 1000) + 1200;

/**
 * ÚNICA espera por tempo da suíte (critério de aceite do O4-QA-01.1): a partida só vale se durar o mínimo antifraude
 * medido no servidor (`now() − started_at`, gamificacao.md §3.2). É regra de negócio, não sincronização: sem ela, a
 * partida jogada rápido demais volta como `TOO_FAST`. `startedAt` é marcado ANTES de a partida abrir, então a conta
 * só pode errar para mais.
 */
export async function waitForAntifraudMinimum(
  startedAt: number,
  game: GameTypeRow,
  items: number,
): Promise<void> {
  const remaining = startedAt + antifraudMinimumMs(game, items) - Date.now();
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
}

/** Partida pela API (abre, respeita o mínimo antifraude, fecha). `wrong = 0` = perfeita. */
export async function playViaApi(
  client: SupabaseClient,
  args: {
    stageId: string | null;
    game: GameTypeRow;
    words: Word[];
    mode?: "stage" | "free" | "review";
    wrong?: number;
    items?: number;
  },
): Promise<{ items: number; correct: number; result: GameResult }> {
  const wrong = args.wrong ?? 0;
  const items = args.items ?? Math.min(args.game.min_items, args.words.length);
  const correct = wrong >= 5 ? 0 : items;
  const startedAt = Date.now();
  const started = await rpc<{ session_id: string }>(client, "start_game_session", {
    p_stage_id: args.stageId,
    p_game_type: args.game.code,
    p_mode: args.mode ?? "stage",
  });
  await waitForAntifraudMinimum(startedAt, args.game, items);
  const result = await rpc<GameResult>(client, "complete_game_session", {
    p_session_id: started.session_id,
    p_correct: correct,
    p_wrong: wrong,
    p_items: items,
    p_word_results: args.words.slice(0, items).map((w) => ({ word_id: w.id, correct: wrong < 5 })),
  });
  return { items, correct, result };
}

// ---------------------------------------------------------------------------------------------------------------
// Jogador de UI
// ---------------------------------------------------------------------------------------------------------------

export type PlayOptions = {
  /** Tipo do jogo (limites antifraude). */
  game: GameTypeRow;
  /** Palavras da etapa (ou da revisão) — fonte das respostas certas. */
  words: Word[];
  /** `Date.now()` marcado antes de abrir a página do jogo. */
  startedAt: number;
  /** Índices (0-based) dos itens a responder errado de propósito. */
  wrongAt?: readonly number[];
  /** `keyboard` = só teclado (Tab, setas, Enter, Espaço, digitação); `pointer` = toque/clique. */
  input?: "pointer" | "keyboard";
  /** Chamado com a partida já começada, antes do 1º item (ex.: conferir pausa e ordem de foco). */
  beforePlay?: () => Promise<void>;
};

export type PlayOutcome = { items: number; wrong: number };

const norm = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Itens da partida: `aria-valuemax` da barra "Progresso da partida" do HUD; no Quiz relâmpago a barra é a do tempo,
 * e o total vem do rótulo "{feitos}/{total}" (jogos/README.md › Layout).
 */
export async function hudTotal(page: Page): Promise<number> {
  const hud = page.getByLabel("Status da partida");
  const bar = hud.getByRole("progressbar", { name: "Progresso da partida" });
  if ((await bar.count()) > 0) return Number(await bar.getAttribute("aria-valuemax"));
  const match = /(\d+)\s*\/\s*(\d+)/.exec(await hud.innerText());
  expect(match, "progresso no HUD").not.toBeNull();
  return Number(match?.[2]);
}

/** Abre a intro e começa a partida (Enter no "Começar", que recebe o foco quando a sessão abre). */
export async function startFromIntro(page: Page, input: "pointer" | "keyboard") {
  const start = page.getByRole("button", { name: "Começar" });
  await expect(start).toBeEnabled({ timeout: 30_000 });
  if (input === "keyboard") {
    await expect(start).toBeFocused();
    await page.keyboard.press("Enter");
  } else {
    await start.click();
  }
  await expect(start).toBeHidden();
}

/** O elemento focado (nome acessível aproximado), para conferir a ordem de foco. */
export async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return "";
    const aria = el.getAttribute("aria-label");
    if (aria) return aria.trim();
    // Campos e radios: o nome vem do <label> associado.
    const labels = (el as HTMLInputElement).labels;
    if (labels && labels.length > 0) {
      return [...labels].map((label) => label.innerText.trim()).join(" ");
    }
    return (el.innerText || el.textContent || "").trim();
  });
}

/** Foco visível: o elemento focado casa `:focus-visible` e tem anel (outline ou box-shadow) desenhado. */
export async function expectVisibleFocus(page: Page) {
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { ok: false, why: "nada focado" };
    const style = getComputedStyle(el);
    const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
    const shadow = style.boxShadow !== "none" && style.boxShadow !== "";
    return {
      ok: el.matches(":focus-visible") && (outline || shadow),
      why: `${el.tagName} focus-visible=${el.matches(":focus-visible")} outline=${style.outlineStyle}/${style.outlineWidth} shadow=${style.boxShadow}`,
    };
  });
  expect(ring.ok, `foco visível (${ring.why})`).toBe(true);
}

/** Texto do enunciado que rotula o radiogroup (na Imagem → palavra, o nome da imagem). */
async function promptText(page: Page, group: Locator): Promise<string> {
  const id = await group.getAttribute("aria-labelledby");
  expect(id, "radiogroup rotulado pelo enunciado").toBeTruthy();
  const prompt = page.locator(`[id="${id}"]`);
  const picture = prompt.getByRole("img");
  if ((await picture.count()) > 0) {
    return (await picture.getAttribute("aria-label")) ?? (await picture.getAttribute("alt")) ?? "";
  }
  return prompt.innerText();
}

/** Jogos de opções (Quiz relâmpago, Verdadeiro ou falso, Complete a frase, Imagem → palavra). */
async function playOptions(
  page: Page,
  code: string,
  options: PlayOptions,
  total: number,
): Promise<number> {
  const group = page.getByRole("radiogroup");
  const byEn = new Map(options.words.map((w) => [norm(w.en), w]));
  const byPt = new Map(options.words.map((w) => [norm(w.pt), w]));
  let previous = "";
  let wrong = 0;
  for (let i = 0; i < total; i += 1) {
    // Novo item: enunciado diferente do anterior e opções liberadas.
    await expect.poll(async () => promptText(page, group)).not.toBe(previous);
    await expect(group.getByRole("radio").first()).toBeEnabled();
    const prompt = await promptText(page, group);
    previous = prompt;
    const labels = (await group.getByRole("radio").allInnerTexts()).map((t) =>
      // o número do atalho (1–4) fica antes do rótulo
      t.replace(/^\s*\d\s*/, "").trim(),
    );
    const text = norm(prompt);
    let answer = "";
    if (code === "quick_quiz") {
      const en = text.replace(/^o que significa\s*/, "");
      const pt = text.replace(/^como se diz em inglês\s*/, "");
      answer = text.startsWith("o que significa")
        ? (byEn.get(en)?.pt ?? "")
        : (byPt.get(pt)?.en ?? "");
    } else if (code === "true_false") {
      const [en = "", shown = ""] = text
        .replace(/\. verdadeiro ou falso\?$/, "")
        .split(" significa ");
      answer = norm(byEn.get(en.trim())?.pt ?? "") === shown.trim() ? "Verdadeiro" : "Falso";
    } else if (code === "fill_blank") {
      const board = norm(await page.locator("[data-game-board]").innerText());
      answer =
        labels.find((label) => {
          const word = byEn.get(norm(label));
          return word !== undefined && board.includes(norm(word.example_pt));
        }) ?? "";
    } else if (code === "picture_word") {
      const pt = text.replace(/^imagem: /, "");
      answer = byPt.get(pt)?.en ?? "";
    }
    const index = labels.findIndex((label) => norm(label) === norm(answer));
    expect(
      index,
      `resposta "${answer}" entre as opções de "${prompt}" (${labels.join(" | ")})`,
    ).toBeGreaterThanOrEqual(0);
    const makeWrong = options.wrongAt?.includes(i) ?? false;
    const choice = makeWrong ? (index + 1) % labels.length : index;
    if (i === total - 1) await waitForAntifraudMinimum(options.startedAt, options.game, total);
    if (options.input === "keyboard") {
      // Jogos de opções: o foco vai para o enunciado; Tab entra no radiogroup (roving tabindex), setas escolhem.
      await page.keyboard.press("Tab");
      const radios = group.getByRole("radio");
      const focusedIndex = await radios.evaluateAll((els) =>
        els.indexOf(document.activeElement as HTMLElement),
      );
      expect(focusedIndex, "Tab a partir do enunciado entra nas opções").toBeGreaterThanOrEqual(0);
      await expectVisibleFocus(page);
      const key = choice > focusedIndex ? "ArrowDown" : "ArrowUp";
      for (let k = 0; k < Math.abs(choice - focusedIndex); k += 1) await page.keyboard.press(key);
      await expect(radios.nth(choice)).toBeFocused();
      await page.keyboard.press(i % 2 === 0 ? "Space" : "Enter");
    } else {
      await group.getByRole("radio").nth(choice).click();
    }
    if (makeWrong) {
      wrong += 1;
      const next = page.getByRole("button", { name: "Próxima" });
      // Após erro, o foco vai para "Próxima" (README › Interação › Foco).
      if (options.input === "keyboard") {
        await expect(next).toBeFocused();
        await page.keyboard.press("Enter");
      } else {
        await next.click();
      }
    }
  }
  return wrong;
}

async function playTypeTranslation(page: Page, options: PlayOptions, total: number) {
  const field = page.getByRole("textbox", { name: "Em inglês" });
  const byPt = new Map(options.words.map((w) => [norm(w.pt), w]));
  const board = page.getByTestId("type-translation-board");
  let previous = "";
  for (let i = 0; i < total; i += 1) {
    await expect(field).toBeEditable();
    await expect(field).toHaveValue("");
    const lines = (await board.innerText()).split("\n").map(norm);
    const word = lines.map((line) => byPt.get(line)).find(Boolean);
    expect(word, `palavra do item ${i + 1}`).toBeDefined();
    expect(word?.pt).not.toBe(previous);
    previous = word?.pt ?? "";
    if (i === total - 1) await waitForAntifraudMinimum(options.startedAt, options.game, total);
    await field.fill(word?.en ?? "");
    await field.press("Enter");
    if (i < total - 1) await expect(field).not.toHaveValue(word?.en ?? "");
  }
  return 0;
}

async function playHangman(page: Page, options: PlayOptions, total: number) {
  const board = page.getByTestId("hangman-board");
  const byPt = new Map(options.words.map((w) => [norm(w.pt), w]));
  const answer = board.getByRole("img", { name: /^Palavra de \d+ letras:/ });
  let previous = "";
  for (let i = 0; i < total; i += 1) {
    await expect(answer).toHaveAccessibleName(/^Palavra de \d+ letras: vazia/);
    const lines = (await board.innerText()).split("\n").map(norm);
    const word = lines.map((line) => byPt.get(line)).find((w) => w && w.pt !== previous);
    expect(word, `palavra ${i + 1} da Forca`).toBeDefined();
    previous = word?.pt ?? "";
    const letters = [...new Set((word?.en ?? "").toUpperCase().split(""))];
    if (options.input === "keyboard") {
      // Foco dentro do tabuleiro: Tab até o teclado de letras (as letras digitadas valem com o foco no tabuleiro).
      if (i === 0) {
        await page.keyboard.press("Tab");
        await expectVisibleFocus(page);
        await expect(board.locator(":focus")).toHaveCount(1);
      }
    }
    for (const [k, letter] of letters.entries()) {
      if (i === total - 1 && k === letters.length - 1) {
        await waitForAntifraudMinimum(options.startedAt, options.game, total);
      }
      if (options.input === "keyboard") await page.keyboard.press(letter.toLowerCase());
      else await board.getByRole("button", { name: `Letra ${letter}`, exact: true }).click();
    }
  }
  return 0;
}

async function playMatchPairs(page: Page, options: PlayOptions, total: number) {
  const english = page.getByRole("listbox", { name: "Inglês" });
  const portuguese = page.getByRole("listbox", { name: "Português" });
  const byEn = new Map(options.words.map((w) => [norm(w.en), w]));
  // Itens livres (os já ligados têm o nome "…, par n, certo").
  const free = english.getByRole("option", { name: /^(?!.*, par \d+, certo$)/ });
  for (let matched = 0; matched < total; matched += 1) {
    // Rodadas de 5 pares: depois da transição, os itens livres da rodada seguinte aparecem.
    await expect(free.first()).toBeVisible();
    const enOption = free.first();
    const en = (await enOption.getAttribute("aria-label")) ?? "";
    const pt = byEn.get(norm(en))?.pt ?? "";
    expect(pt, `tradução de ${en}`).not.toBe("");
    const ptOption = portuguese.getByRole("option", { name: pt, exact: true });
    if (matched === total - 1)
      await waitForAntifraudMinimum(options.startedAt, options.game, total);
    if (options.input === "keyboard") {
      await moveGridFocusTo(page, enOption);
      await page.keyboard.press("Space");
      await expect(enOption).toHaveAttribute("aria-selected", "true");
      await moveGridFocusTo(page, ptOption);
      await page.keyboard.press("Enter");
    } else {
      await enOption.click();
      await ptOption.click();
    }
    if (matched < total - 1) {
      await expect(
        english.getByRole("option", { name: new RegExp(`^${en}, par \\d+, certo$`) }),
      ).toBeVisible();
    }
  }
  return 0;
}

/** Grade com roving tabindex (2 colunas): setas até o alvo, conferindo o foco visível a cada passo. */
async function moveGridFocusTo(page: Page, target: Locator) {
  const position = async (loc: Locator | null) =>
    page.evaluate(
      (el) => {
        const node = (el ?? document.activeElement) as HTMLElement | null;
        const list = node?.closest("[role=listbox]");
        const lists = [...document.querySelectorAll("[role=listbox]")];
        const options = list ? [...list.querySelectorAll("[role=option]")] : [];
        return { col: list ? lists.indexOf(list) : -1, row: node ? options.indexOf(node) : -1 };
      },
      loc ? await loc.elementHandle() : null,
    );
  const goal = await position(target);
  for (let guard = 0; guard < 24; guard += 1) {
    const now = await position(null);
    if (now.col === goal.col && now.row === goal.row) break;
    if (now.col < 0) await page.keyboard.press("Tab");
    else if (now.col < goal.col) await page.keyboard.press("ArrowRight");
    else if (now.col > goal.col) await page.keyboard.press("ArrowLeft");
    else if (now.row < goal.row) await page.keyboard.press("ArrowDown");
    else await page.keyboard.press("ArrowUp");
  }
  await expect(target).toBeFocused();
  await expectVisibleFocus(page);
}

/**
 * Joga uma partida já aberta (página do jogo carregada) até o ResultPanel. Devolve o número de itens e de erros.
 */
export async function playGame(page: Page, options: PlayOptions): Promise<PlayOutcome> {
  const input = options.input ?? "pointer";
  await startFromIntro(page, input);
  const total = await hudTotal(page);
  await options.beforePlay?.();
  const code = options.game.code;
  let wrong = 0;
  if (["quick_quiz", "true_false", "fill_blank", "picture_word"].includes(code)) {
    wrong = await playOptions(page, code, { ...options, input }, total);
  } else if (code === "type_translation") {
    wrong = await playTypeTranslation(page, { ...options, input }, total);
  } else if (code === "hangman") {
    wrong = await playHangman(page, { ...options, input }, total);
  } else if (code === "match_pairs") {
    wrong = await playMatchPairs(page, { ...options, input }, total);
  } else {
    throw new Error(`jogador de UI sem suporte a ${code}`);
  }
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /^Partida (concluída|perfeita)!$|^Revisão feita!$/,
    }),
  ).toBeVisible({
    timeout: 30_000,
  });
  return { items: total, wrong };
}
