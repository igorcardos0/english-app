import { randomUUID } from "node:crypto";

import { test as base, expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * E2E de estudo (O2-FE-02.2) — critério de integração da Onda 2.
 * Parte 1 (API, sem depender da UI): aluno novo → onboarding → 3 jogos sugeridos da 1ª etapa → confere XP, sequência,
 *   progresso da etapa, conquista e desbloqueio contra docs/dados/gamificacao.md; depois uma partida falhada (wrong = 5).
 * Parte 2 (UI curta): login desse aluno → /inicio e /estudar mostram o progresso; abre um jogo da Etapa 2 sem violação de CSP.
 *
 * Mesmo padrão de tests/e2e/shell.spec.ts: pula sozinho com as chaves fictícias do playwright.config.ts; fixture que falha
 * com qualquer violação de CSP. Para rodar contra o build de produção com o Supabase local:
 *   pnpm build && pnpm start --port 3100   (lê o .env.local)
 *   set -a; . ./.env.local; set +a; pnpm exec playwright test tests/e2e/study.spec.ts --project=mobile-chromium
 */
const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const violations: string[] = [];
      await page.exposeFunction("__bitReportCspViolation", (detail: string) => {
        violations.push(detail);
      });
      await page.addInitScript(() => {
        document.addEventListener(
          "securitypolicyviolation",
          (event) => {
            const report = (window as unknown as { __bitReportCspViolation?: (d: string) => void })
              .__bitReportCspViolation;
            report?.(`${event.violatedDirective} ${event.blockedURI} @ ${event.documentURI}`);
          },
          true,
        );
      });
      page.on("console", (message) => {
        if (message.type() === "error" && /content.security.policy/i.test(message.text())) {
          violations.push(`console: ${message.text()}`);
        }
      });
      await use();
      expect(violations, "violações de CSP (SR-FE-65)").toEqual([]);
    },
    { auto: true },
  ],
});

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:55321";
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const HAS_LOCAL_SUPABASE = PUBLISHABLE_KEY !== "" && !PUBLISHABLE_KEY.includes("EXAMPLE");
const SKIP_REASON =
  "Precisa do Supabase local com as chaves reais: exporte as variáveis do .env.local antes de rodar " +
  "(ver o cabeçalho de tests/e2e/study.spec.ts).";

/** Versão dos termos aceita no cadastro (src/lib/legal/types.ts › TERMS_VERSION). */
const TERMS_VERSION = "2026-10";

type GameTypeRow = {
  code: string;
  min_items: number;
  max_items: number;
  min_seconds: number;
  min_seconds_per_item: number;
  uses_sentences: boolean;
};
type Settings = {
  xp_game_base: number;
  xp_per_correct: number;
  xp_game_cap: number;
  xp_perfect_bonus: number;
  xp_daily_cap: number;
};
type StageRow = { id: string; position: number; unlocked: boolean; completed: boolean };
type LevelRow = { position: number; stages: StageRow[] };
type StageContent = {
  words: { id: string }[];
  sentences: { id: string }[];
  suggested_games: string[];
  compatible_games: string[];
};
type GameResult = {
  status: "completed" | "failed" | "rejected";
  reason?: string;
  xp_awarded: number;
  xp_total: number;
  streak: { current: number; extended: boolean };
  stage: {
    stage_id: string;
    games_completed: number;
    completed: boolean;
    just_completed: boolean;
    next_stage_id: string | null;
  } | null;
  new_achievements: { code: string; title_pt: string }[];
};

/** gamificacao.md §4: 0 se wrong ≥ 5; senão least(base + per_correct × correct, cap) + (perfeita ? bônus : 0). */
function expectedXp(s: Settings, correct: number, items: number, wrong: number): number {
  if (wrong >= 5) return 0;
  const perfect = wrong === 0 && correct === items;
  return (
    Math.min(s.xp_game_base + s.xp_per_correct * correct, s.xp_game_cap) +
    (perfect ? s.xp_perfect_bonus : 0)
  );
}

/** Tempo mínimo antifraude (gamificacao.md §3.2) + folga de relógio. */
const minWaitMs = (g: GameTypeRow, items: number) =>
  Math.ceil(Math.max(g.min_seconds, g.min_seconds_per_item * items) * 1000) + 1200;

async function rpc<T>(
  client: SupabaseClient,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.code ?? ""} ${error.message}`);
  return data as T;
}

/** Abre, espera o tempo mínimo e fecha uma partida. `correct = items, wrong = 0` = perfeita. */
async function playSession(
  client: SupabaseClient,
  stageId: string,
  game: GameTypeRow,
  content: StageContent,
  outcome: { wrong: number },
): Promise<{ items: number; correct: number; result: GameResult }> {
  const material = game.uses_sentences ? content.sentences.length : content.words.length;
  const items = Math.min(game.min_items, material);
  const correct = outcome.wrong >= 5 ? 0 : items;
  const started = await rpc<{ session_id: string }>(client, "start_game_session", {
    p_stage_id: stageId,
    p_game_type: game.code,
    p_mode: "stage",
  });
  await new Promise((resolve) => setTimeout(resolve, minWaitMs(game, items)));
  const wordResults = content.words
    .slice(0, items)
    .map((w) => ({ word_id: w.id, correct: outcome.wrong < 5 }));
  const result = await rpc<GameResult>(client, "complete_game_session", {
    p_session_id: started.session_id,
    p_correct: correct,
    p_wrong: outcome.wrong,
    p_items: items,
    p_word_results: wordResults,
  });
  return { items, correct, result };
}

test.describe("estudo: 3 jogos concluem a 1ª etapa (API) e a UI mostra o progresso", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(!HAS_LOCAL_SUPABASE, SKIP_REASON);

  // Aluno fictício por execução (só existe no Supabase local).
  let email = "";
  let password = "";
  let firstStageId = "";
  let secondStageId = "";
  let secondStageGame = "";
  let xpTotal = 0;

  test.beforeAll(({}, testInfo) => {
    email = `e2e-study-${Date.now()}-${testInfo.project.name}@bitenglish.test`;
    password = `E2e-${randomUUID()}`;
  });

  test("Parte 1 (API): XP, sequência, etapa, conquista e desbloqueio conferem com gamificacao.md", async () => {
    test.setTimeout(240_000);
    const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Cadastro (confirmação de e-mail desligada, D-A2) com os campos exigidos pelo trigger de termos.
    const signUp = await client.auth.signUp({
      email,
      password,
      options: { data: { terms_version: TERMS_VERSION, adult_confirmed: true } },
    });
    expect(signUp.error, "cadastro").toBeNull();
    const userId = signUp.data.user?.id ?? "";
    expect(signUp.data.session, "sessão logo após o cadastro").not.toBeNull();

    // Onboarding concluído (o que o app grava no último passo).
    const onboarding = await client
      .from("profiles")
      .update({ display_name: "Estudo E2E", onboarded_at: new Date().toISOString() })
      .eq("id", userId);
    expect(onboarding.error, "onboarding").toBeNull();

    const settingsRes = await client
      .from("settings")
      .select("xp_game_base, xp_per_correct, xp_game_cap, xp_perfect_bonus, xp_daily_cap")
      .single();
    expect(settingsRes.error).toBeNull();
    const settings = settingsRes.data as Settings;
    const typesRes = await client
      .from("game_types")
      .select("code, min_items, max_items, min_seconds, min_seconds_per_item, uses_sentences");
    expect(typesRes.error).toBeNull();
    const gameTypes = new Map((typesRes.data as GameTypeRow[]).map((g) => [g.code, g]));

    const levels = await rpc<LevelRow[]>(client, "get_study_path");
    const ordered = levels
      .slice()
      .sort((a, b) => a.position - b.position)
      .flatMap((l) => l.stages.slice().sort((a, b) => a.position - b.position));
    expect(ordered.length).toBeGreaterThan(1);
    const [first, second] = ordered as [StageRow, StageRow];
    expect(first.unlocked).toBe(true);
    expect(second.unlocked).toBe(false);
    firstStageId = first.id;
    secondStageId = second.id;

    const content = await rpc<StageContent>(client, "get_stage_content", {
      p_stage_id: firstStageId,
    });
    expect(content.suggested_games).toHaveLength(3);

    for (const [index, code] of content.suggested_games.entries()) {
      const game = gameTypes.get(code);
      expect(game, `game_types.${code}`).toBeDefined();
      const { items, correct, result } = await playSession(client, firstStageId, game!, content, {
        wrong: 0,
      });
      const label = `${index + 1}ª partida (${code})`;
      expect(result.status, label).toBe("completed");
      expect(result.xp_awarded, `${label}: XP §4`).toBe(expectedXp(settings, correct, items, 0));
      xpTotal += result.xp_awarded;
      expect(result.xp_total, `${label}: xp_total somado`).toBe(xpTotal);
      expect(result.streak.current, `${label}: sequência`).toBe(1);
      expect(result.streak.extended, `${label}: extended só na 1ª`).toBe(index === 0);
      expect(result.stage?.stage_id).toBe(firstStageId);
      expect(result.stage?.games_completed, `${label}: games_completed`).toBe(index + 1);
      expect(result.stage?.just_completed, `${label}: just_completed`).toBe(index === 2);
      const codes = result.new_achievements.map((a) => a.code);
      if (index === 0) expect(codes).toContain("perfect-round");
      if (index === 2) {
        expect(result.stage?.completed).toBe(true);
        expect(codes, "conquista da 1ª etapa").toContain("first-lesson");
        expect(result.stage?.next_stage_id, "próxima etapa").toBe(secondStageId);
      } else {
        expect(codes).not.toContain("first-lesson");
      }
    }

    // A 2ª etapa ficou desbloqueada.
    const after = await rpc<LevelRow[]>(client, "get_study_path");
    const afterStages = after.flatMap((l) => l.stages);
    expect(afterStages.find((s) => s.id === firstStageId)?.completed).toBe(true);
    expect(afterStages.find((s) => s.id === secondStageId)?.unlocked).toBe(true);

    // Partida falhada (wrong = 5): 0 XP, sequência inalterada, não conta etapa.
    const content2 = await rpc<StageContent>(client, "get_stage_content", {
      p_stage_id: secondStageId,
    });
    secondStageGame = content2.suggested_games[0] ?? content2.compatible_games[0] ?? "";
    const failedGame = gameTypes.get(secondStageGame)!;
    const failed = await playSession(client, secondStageId, failedGame, content2, { wrong: 5 });
    expect(failed.result.status).toBe("failed");
    expect(failed.result.xp_awarded).toBe(0);
    expect(failed.result.xp_total).toBe(xpTotal);
    expect(failed.result.streak.current).toBe(1);
    expect(failed.result.streak.extended).toBe(false);
    expect(failed.result.stage?.games_completed ?? 0).toBe(0);

    await client.auth.signOut();
  });

  async function login(page: Page) {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/inicio/, { timeout: 30_000 });
  }

  test("Parte 2 (UI): Início e Estudar mostram o progresso; um jogo da Etapa 2 abre sem violação de CSP", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    test.skip(firstStageId === "", "depende da Parte 1");
    await login(page);

    // Início: o card "Continuar" já aponta a Etapa 2 (0 de 3 jogos).
    await expect(page.getByRole("region", { name: "Continuar: Nível 1 · Etapa 2" })).toBeVisible();

    // Estudar: Etapa 1 concluída, Etapa 2 disponível.
    await page.goto("/estudar");
    await expect(page.getByRole("link", { name: "Etapa 1 do Nível 1, concluída" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Etapa 2 do Nível 1, disponível/ })).toBeVisible();

    // XP e sequência: o Início desta onda não mostra os números; o Perfil mostra (frente .3).
    await page.goto("/perfil");
    await expect(page.getByText(`Nível 1 · ${xpTotal} XP`)).toBeVisible();
    await expect(page.getByRole("main")).toContainText(/(^|\D)1\s*,?\s*dias seguidos/);

    // Jogo da Etapa 2 (modo foco) carrega o motor.
    const slug =
      secondStageGame === "scramble" ? "word-scramble" : secondStageGame.replace(/_/g, "-");
    await page.goto(`/estudar/etapa/${secondStageId}/jogar/${slug}`);
    await expect(page.getByRole("button", { name: "Começar" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Começar" }).click();
    await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  });
});
