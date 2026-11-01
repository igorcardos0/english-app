# O2-FE-02 — Contrato do motor de jogo (comum às frentes .1, .2 e .3)

Autor: lead-frontend | Vale para: frontend-ui (.1), frontend-performance-seo (.2), frontend-cro-analytics (.3).
Este arquivo é a **fonte única** das interfaces entre as três frentes que rodam em paralelo. Ninguém muda um contrato
sozinho: se precisar, implemente do jeito aqui descrito e registre a sugestão no relatório.

---

## 1. Dono de cada arquivo compartilhado (escopos disjuntos)

| Arquivo / pasta | Dono | Quem consome |
|---|---|---|
| `src/games/engine/types.ts` (§3, texto exato) | .1 frontend-ui — **1º arquivo que cria** | todos |
| `src/games/engine/random.ts` (§4) | .1 — 1º passo | todos (lógica dos jogos) |
| `src/games/testing/fixtures.ts` + `src/games/testing/fixtures/*.json` (§5) | .1 — 1º passo | todos (testes) |
| `src/games/registry.ts` (§6) | .1 — 1º passo | motor |
| `src/games/engine/**` (motor, reducer `logic.ts`, hooks, `game-player.tsx`) | .1 | — |
| `src/components/games/{game-tile,action-bar,reveal-answer,hint-button}.tsx`, `src/games/engine/use-roving-grid.ts`, `src/components/ui/progress-bar.tsx` (§7.1) | .1 — 2º passo | .2 e .3 |
| `src/components/ui/stat-card.tsx` (§7.7) | .3 — 1º passo | .1 (resultado da etapa) |
| `src/components/games/letter-keyboard.tsx` (§7.2) | .2 | só .2 |
| `src/components/games/option-grid.tsx` (§7.3) | .3 | só .3 |
| `src/components/ui/lottie-effect.tsx`, `src/hooks/use-reduced-motion.ts` (§7.4) | .2 — 1º passo | .1 e .3 |
| `src/components/ui/emoji-image.tsx` + `public/emoji/**` (§7.5) | .2 — 1º passo | .1, .3 |
| `src/components/games/report-content-sheet.tsx` + `src/lib/games/report-actions.ts` (§7.6) | .3 — 1º passo | .1 (pausa e ResultPanel) |
| `src/lib/achievements.ts` (§7.7) | .3 — 1º passo | .1 (diálogo de conquista) |
| `src/lib/games/timer-preference.ts` (§7.8) | .3 | .3 (quick-quiz) |
| `src/lib/study/**` (leituras e Server Actions de jogo/etapa/revisão) (§8) | .1 | .2 (hub Jogos) |
| `src/lib/games.ts` (mapa slug × código, já existe) | .1 (pode acrescentar helpers; não renomear o que existe) | todos (só leitura) |
| `src/components/layout/app-routes.ts` | .1 (inclui as sub-rotas das telas de .2 e .3, §9) | — |
| `src/app/(app)/layout.tsx`, `src/app/(app)/(main)/layout.tsx`, novo `src/app/(app)/(focus)/layout.tsx` | .1 | — |
| `package.json` (só acrescentar) | .2 — instala `lottie-web@5.13.0` e `@vitest/coverage-v8@5.0.5` no 1º passo | ninguém mais mexe; peça ao lead |

Jogos (`src/games/<slug>/{index.ts,logic.ts,logic.test.ts,board.tsx,board.test.tsx}` + subpastas):
- **.1 frontend-ui:** `memory`, `match-pairs`.
- **.2 frontend-performance-seo:** `word-search`, `hangman`, `word-scramble`, `crossword`, `type-translation`.
- **.3 frontend-cro-analytics:** `quick-quiz`, `true-false`, `fill-blank`, `picture-word`, `sentence-order`.

**Placeholder (1º passo de .2 e .3, e de .1 para os seus):** antes de qualquer outra coisa, crie `src/games/<slug>/index.ts` de
cada jogo seu com exatamente isto (troque o slug), para o registro compilar desde o início; depois substitua pela implementação:

```ts
import type { GameModule } from "@/games/engine/types";

const game: GameModule<null> = { slug: "hangman", rule: "", buildRound: () => null, Board: () => null };

export default game;
```

Arquivo do contrato ainda não existe quando você precisar? Não o crie: siga com outra parte (os testes do Vitest rodam com
`import type` mesmo sem o arquivo) e confira de novo depois. Se depois de 30 min ainda faltar, registre como bloqueio no relatório.

---

## 2. Contrato do banco que manda (não o do design)

O design (`docs/design/ux/jogos/README.md`) tem campos marcados "[a confirmar: dados]". **Vale o banco**
(`docs/dados/gamificacao.md` §3.3 e §9, decisão D-A6 em `docs/techlead/decisoes-autonomas.md`):

- `complete_game_session(p_session_id, p_correct, p_wrong, p_items, p_word_results)`:
  - `p_items` = itens da partida, dentro de `[min_items, max_items]` do jogo (revisão: piso `review_min_items`) **e** ≤ material publicado da etapa;
  - `p_correct` = itens resolvidos **sem perder vida neles** (0..items);
  - `p_wrong` = **vidas perdidas** (0..5). `wrong = 5` → partida `failed` (0 XP);
  - se não falhou: `correct + wrong ≥ items` (vale sozinho com a semântica do §3);
  - `p_word_results` = array de no máximo 50 objetos **exatamente** `{ "word_id": "<uuid>", "correct": true|false }` — nada de `near_miss`
    nem outras chaves; palavras distintas ≤ items; só palavras da etapa (stage/free) ou do `word_progress` do aluno (review).
- Resposta (completed/failed): `xp_awarded`, `xp_today`, `daily_cap_reached`, `xp_total`, `level`, `level_up`,
  `streak {current, longest, freezes, extended, freezes_used}`, `daily_goal {minutes_today, goal_minutes, reached}`,
  `stage {stage_id, games_completed, game_types_completed[], completed, just_completed, next_stage_id} | null`,
  `words_learned`, `new_achievements [{code, title_pt}]`. Rejeitada: `{status:'rejected', reason, xp_awarded:0}`.
- Nomes do design → banco: `xp_gained`→`xp_awarded`; `achievements_new`→`new_achievements`; `stage.completed_now`→`stage.just_completed`;
  `streak.extended_today`→`streak.extended`; `streak.freeze_used`→`streak.freezes_used > 0`; `daily_goal.reached_now` não existe
  (derive: `reached` e os minutos de antes desta partida abaixo da meta); `xp_breakdown` não existe (calcule a exibição com `settings`).
- Tempo mínimo antifraude: `greatest(game_types.min_seconds, game_types.min_seconds_per_item × items)` pelo relógio do servidor.
- Códigos `game_types.code`: slug com `_`, exceção `word-scramble` ↔ `scramble` (mapa em `src/lib/games.ts`).
- Erros: `docs/dados/erros.md` + `src/lib/errors.ts` (`translateDbError`, `gameSessionResultMessage`). `ACCOUNT_BANNED` →
  `handleAccountBanned()` de `src/lib/auth/banned.ts` (fora de try/catch). Nunca mostrar `error.message` cru.

---

## 3. `src/games/engine/types.ts` — texto exato (o .1 cria assim; comentários podem ser ampliados, tipos não)

```ts
// src/games/engine/types.ts — CONTRATO motor × jogos (docs/techlead/tarefas/O2-FE-02-contrato-motor.md §3).
import type { ComponentType } from "react";

export const GAME_SLUGS = [
  "memory",
  "word-search",
  "hangman",
  "word-scramble",
  "match-pairs",
  "quick-quiz",
  "fill-blank",
  "picture-word",
  "crossword",
  "sentence-order",
  "true-false",
  "type-translation",
] as const;
export type GameSlug = (typeof GAME_SLUGS)[number];

export type GameMode = "stage" | "free" | "review";

/** Palavra publicada (get_stage_content.words ou due_reviews), em camelCase. */
export type GameWord = {
  id: string;
  key: string;
  en: string;
  pt: string;
  partOfSpeech: string;
  /** Nome do arquivo Twemoji (ex.: "1f34e"); null = sem imagem. */
  emoji: string | null;
  exampleEn: string;
  examplePt: string;
  distractorsEn: readonly string[];
  distractorsPt: readonly string[];
  crosswordClue: string;
};

/** Frase publicada da etapa (só sentence-order usa). */
export type GameSentence = { id: string; en: string; pt: string; targetWordId: string | null };

export type CrosswordEntry = {
  wordId: string;
  number: number;
  direction: "across" | "down";
  /** linha/coluna da 1ª letra, base 0 */
  row: number;
  col: number;
  length: number;
};
export type CrosswordLayout = { rows: number; cols: number; entries: readonly CrosswordEntry[] };

/** Material de uma partida. Na revisão: stageId null, sentences [], crossword null. */
export type GameContent = {
  mode: GameMode;
  stageId: string | null;
  words: readonly GameWord[];
  sentences: readonly GameSentence[];
  crossword: CrosswordLayout | null;
  /** Faixa de itens aceita pelo servidor para ESTE jogo neste modo (revisão: piso = review_min_items). */
  minItems: number;
  maxItems: number;
};

/** Um item da partida. Cada item avalia no máximo UMA palavra (vai no word_results). */
export type GameItem = {
  /** único na partida */
  id: string;
  /** palavra avaliada; null quando o item não tem palavra (frase sem target) */
  wordId: string | null;
  /** frase do item (sentence-order), para o "Reportar erro" */
  sentenceId: string | null;
  /** rótulos para "Palavras para reforçar", anúncios e report: palavra (ou frase) em inglês e em português */
  en: string;
  pt: string;
};

export type GameRound<D = unknown> = {
  /** items.length é o p_items enviado ao servidor */
  items: readonly GameItem[];
  /** estado inicial próprio do jogo (grade, opções, cartas…), serializável */
  data: D;
};

export type MascotCue = "correct" | "wrong" | "hint" | "info";

export type LottieName =
  | "correct-answer"
  | "glitch-error"
  | "card-flip"
  | "heart-break"
  | "bit-confetti"
  | "xp-coin-fly"
  | "level-up"
  | "streak-fire-loop";

export type FeedbackOptions = {
  /** Fala do Bit; sem ela o motor sorteia uma frase da situação (jogos/README.md › MascotBubble). */
  say?: string;
  /** Texto do aria-live; sem ele o motor monta o padrão ("Certo! dog, cachorro." / "Errado. A resposta certa é … Você tem 4 vidas."). */
  announce?: string;
  /** Resposta certa usada no anúncio padrão de erro (padrão: item.en). */
  answer?: string;
  /** Elemento sobre o qual o motor toca o Lottie de acerto/erro. */
  anchor?: HTMLElement | null;
};

/** API que o motor entrega ao tabuleiro. Objeto estável (mesma referência durante a partida). */
export type GameEngineApi = {
  /**
   * O item terminou. correct=false custa 1 vida, A NÃO SER que o item já tenha perdido vida por loseLife(itemId).
   * Resultado gravado do item = correct && (item nunca perdeu vida). Chamadas repetidas para o mesmo item são ignoradas.
   * Acerto: combo +1; erro: combo zera.
   */
  resolveItem(itemId: string, correct: boolean, feedback?: FeedbackOptions): void;
  /**
   * −1 vida sem terminar item (ex.: seleção inválida no caça-palavras, erro de memória, 1ª verificação errada nas cruzadas).
   * Com itemId, o item fica marcado como errado. Sempre zera o combo.
   */
  loseLife(itemId: string | null, feedback?: FeedbackOptions): void;
  /** Zera o combo sem custo (ex.: memória "não é par"). */
  breakCombo(): void;
  /** Região aria-live polite do jogo (o motor garante ≥ 1 s entre anúncios; o último vence). */
  announce(text: string): void;
  /** Fala do Bit na faixa do mascote (altura fixa, sem CLS). */
  say(cue: MascotCue, text: string): void;
  /** Lottie de feedback (no máx. 1 por vez; respeita movimento reduzido; nunca bloqueia toque). */
  effect(name: LottieName, anchor?: HTMLElement | null): void;
  /** Item visível agora: alvo do "Reportar erro no conteúdo" da pausa. */
  setCurrentItem(itemId: string | null): void;
  /** Pausa a partida e abre o Sheet de report para estes itens (padrão: o item atual). */
  openReport(itemIds?: readonly string[]): void;
  /** Cronômetro do HUD (só o Quiz usa): segundos restantes do item, ou null para esconder. */
  setTimer(secondsLeft: number | null): void;
  /** Contabiliza uma dica usada (só exibição; não muda XP). */
  hintUsed(): void;
};

export type GameBoardProps<D = unknown> = {
  round: GameRound<D>;
  api: GameEngineApi;
  /**
   * true durante intro, pausa, diálogos, report e depois do fim da partida: o tabuleiro ignora entrada,
   * para os próprios cronômetros e (memória) fecha cartas abertas da jogada.
   */
  inactive: boolean;
  /** vidas restantes (0..5) */
  lives: number;
  /** sistema (prefers-reduced-motion) ou "Reduzir animações" ligado */
  reducedMotion: boolean;
  mode: GameMode;
};

export type GameModule<D = unknown> = {
  slug: GameSlug;
  /** Regra em 1 frase para a Intro (microcopy "Intro:" do arquivo do jogo). */
  rule: string;
  /** Texto do progresso no HUD (padrão do motor: "{done}/{total}"). Ex.: memória "2/6 pares". */
  progressLabel?: (done: number, total: number) => string;
  /**
   * PURO e determinístico: mesma (content, seed) → mesma rodada. null = conteúdo insuficiente.
   * Garante: minItems ≤ items.length ≤ maxItems; items.length ≤ nº de palavras (ou frases, em sentence-order) do content;
   * ids de item únicos; wordId sempre de content.words (ou null).
   */
  buildRound(content: GameContent, seed: number): GameRound<D> | null;
  /** Componente cliente ("use client") que renderiza o tabuleiro + a própria barra de ações. */
  Board: ComponentType<GameBoardProps<D>>;
};
```

### 3.1 Semântica que todo tabuleiro segue
- **Acerto/erro de item:** chame `resolveItem` no momento da resposta (o HUD atualiza vidas e combo na hora). Erro com resposta revelada:
  `resolveItem(id, false, { answer })` e depois mostre `RevealAnswer` (§7.1) até o aluno tocar "Próxima".
- **Fim:** o motor encerra a partida **1,2 s** depois de (a) todos os itens resolvidos ou (b) vidas = 0, e passa `inactive=true` no mesmo
  instante. O tabuleiro não chama nada depois disso. Derrota: itens não alcançados ficam fora do `word_results`.
- **Reiniciar** = o motor desmonta o tabuleiro e monta outro com nova semente e nova sessão (não guarde estado fora do componente).
- **Teclado:** o motor trata Esc (pausa), `?` (regra) e o voltar do sistema. O tabuleiro trata o resto (setas, Espaço/Enter, 1–4, A–Z,
  Backspace, D) **só com o foco dentro do tabuleiro** e nunca dentro de campos de texto (WCAG 2.1.4). Nos jogos que digitam letras
  (forca, embaralhada, cruzadas, digite a tradução) a tecla D digita "d"; dica só pelo botão.
- **Foco:** no começo e a cada item novo de jogos de opções, foco no enunciado (`tabindex=-1`); em grades, na grade (1ª célula livre);
  depois de erro revelado, em "Próxima".
- **Movimento reduzido:** sem tremida, sem virada animada, transições ≤ `--bt-duration-fast`; o Lottie o motor resolve.
- **Feedback nunca só por cor:** `GameTile` correct/wrong já trazem glifo `check`/`close`.
- **Copy:** PT-BR exatamente como nas specs (`docs/design/ux/jogos/<slug>.md`); termos em inglês com `lang="en"`.
- **Tokens:** só classes/variáveis do tema (`src/styles/tokens.css`, `src/app/globals.css`); nada de cor ou medida solta.
  Toda célula/tecla/opção ≥ `--bt-size-touch-target`; prove o encaixe em 360 px (e 320 px sem scroll horizontal).

---

## 4. `src/games/engine/random.ts` (o .1 cria)

PRNG determinístico sem dependência. Assinaturas exatas:

```ts
export type Rng = () => number; // [0, 1)
export function createRng(seed: number): Rng; // mulberry32 sobre seed >>> 0
export function seedFromString(text: string): number; // FNV-1a 32 bits (uint32)
export function randomInt(rng: Rng, maxExclusive: number): number; // 0..maxExclusive-1
export function shuffle<T>(rng: Rng, items: readonly T[]): T[]; // Fisher–Yates, devolve cópia
export function sample<T>(rng: Rng, items: readonly T[], count: number): T[]; // count distintos (≤ length), ordem aleatória
```
Proibido `Math.random()` na lógica dos jogos (só o motor gera a semente, com `crypto.getRandomValues`).

---

## 5. Fixtures de conteúdo real (o .1 cria)

`src/games/testing/fixtures/stages.json` — dump **real** do banco local de 3 etapas de níveis diferentes, no formato de `GameContent`
(sem `mode/minItems/maxItems`), com os uuids reais, as frases e o layout de cruzadas: **`l1-s01`, `l3-s06`, `l5-s12`**; e
`src/games/testing/fixtures/game-types.json` com `code, min_items, max_items, review_min_items, min_seconds, min_seconds_per_item` dos 12 jogos.

`src/games/testing/fixtures.ts`:
```ts
export const FIXTURE_STAGE_KEYS = ["l1-s01", "l3-s06", "l5-s12"] as const;
export type FixtureStageKey = (typeof FIXTURE_STAGE_KEYS)[number];
/** Conteúdo de etapa (mode "stage") com minItems/maxItems do jogo. */
export function stageFixture(stageKey: FixtureStageKey, slug: GameSlug, mode?: "stage" | "free"): GameContent;
/** Revisão (mode "review", stageId null): as primeiras `wordCount` palavras de l1-s01 + l3-s06, piso review_min_items. */
export function reviewFixture(slug: "quick-quiz" | "match-pairs", wordCount: number): GameContent;
```
Todo `logic.test.ts` roda a rodada nas **3 etapas** (e o quiz/ligar pares também na revisão com 1, 4 e 10 palavras).

---

## 6. Registro (o .1 cria no 1º passo)

`src/games/registry.ts`: `loadGameModule(slug: GameSlug): Promise<GameModule>` com `import("@/games/<slug>")` por slug (um chunk por jogo —
nenhum jogo entra no bundle de outra rota). Os 12 caminhos existem desde o começo graças aos placeholders do §1.

---

## 7. Componentes compartilhados (props mínimas — pode acrescentar props opcionais, não remover)

### 7.1 Do .1 (2º passo, antes do motor)
- `GameTile` (`src/components/games/game-tile.tsx`): `<button>` com `state: "back" | "front" | "selected" | "correct" | "wrong" | "hint" | "disabled"`,
  `shape: "card" | "cell" | "option"`, `ref` (React 19 ref como prop), demais atributos de botão; glifos `check`/`close`; tremida só sem movimento reduzido
  (componentes.md › GameTile).
- `ActionBar` (`action-bar.tsx`): barra inferior de ações do tabuleiro (safe-area, botões ≥ touch target).
- `RevealAnswer` (`reveal-answer.tsx`): `{ answer: ReactNode; lang?: "en" | "pt"; onNext(): void; onReport(): void; nextLabel?: string }` →
  "Resposta certa: {answer}" + botão "Próxima" (recebe o foco ao aparecer, Enter avança) + link "Reportar erro" (glifo `flag`).
- `HintButton` (`hint-button.tsx`): `{ remaining: number; onUse(): void; disabled?: boolean }` → "Dica {k}" / "Sem dicas" (desativado).
- `useRovingGrid` (`src/games/engine/use-roving-grid.ts`): roving tabindex de grade `{ rows, cols, isCellDisabled?(r,c), onActivate?(r,c) }` →
  `{ getCellProps(r, c), focusCell(r, c), active: {row, col} }` (setas sem passar da borda, Home/End na linha, Espaço/Enter ativa).
- `ProgressBar` (`src/components/ui/progress-bar.tsx`): `{ value: number; max: number; variant?: "default" | "success" | "segmented" | "timer";
  label: string; valueText?: string; className? }` → `role="progressbar"` com `aria-valuenow/max/valuetext` (componentes.md › ProgressBar);
  `segmented` desenha `max` segmentos (ex.: 3 jogos da etapa).

### 7.2 Do .2
- `LetterKeyboard` (`src/components/games/letter-keyboard.tsx`): teclado A–Z na tela com estados por letra (`default | used-correct | used-wrong | disabled`),
  Apagar opcional e slot extra (Dica), `onKey(letter)`, `onBackspace?()`; também aceita teclado físico quando o foco está no tabuleiro.

### 7.3 Do .3
- `OptionGrid` (`src/components/games/option-grid.tsx`): 2–4 opções `GameTile shape="option"`, teclas 1–4, estados por opção, `onChoose(index)`.

### 7.4 Do .2 (1º passo)
- `useReducedMotion()` (`src/hooks/use-reduced-motion.ts`): `boolean` = `prefers-reduced-motion: reduce` **ou** `data-motion="reduce"` no `<html>`
  (preferência "Reduzir animações", `src/lib/theme/preferences.ts`); reage a mudanças; `false` no SSR.
- `LottieEffect` (`src/components/ui/lottie-effect.tsx`, "use client"): `{ name: LottieName; size?: "sm" | "md" | "lg"; loop?: boolean;
  onComplete?(): void; className?: string; reducedMotion?: "last-frame" | "hide" | ReactNode }`. Carrega **sob demanda** o JSON de
  `/brand/lottie/<name>.json` e o player `lottie-web` **light** (`import()` dinâmico, nunca no bundle inicial); `aria-hidden`; com movimento
  reduzido: `"last-frame"` (mostra o último quadro parado), `"hide"` (não renderiza) ou o nó estático passado. Padrões por arquivo
  conforme o "Mapa de uso dos 8 Lottie" (jogos/README.md). Sem `eval` (CSP sem `unsafe-eval`).

### 7.5 Do .2 (1º passo)
- `EmojiImage` (`src/components/ui/emoji-image.tsx`): `{ code: string | null; label: string; size?: "sm" | "md" | "lg" | "xl"; decorative?: boolean; className? }`
  → `<img src="/emoji/<code>.svg" alt={label}>` com largura/altura fixas (sem CLS); `code` null → nada; código fora de
  `^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$` → nada; erro de carga → emoji nativo (`String.fromCodePoint`) com `role="img"` e o mesmo rótulo.

### 7.6 Do .3 (1º passo)
- `ReportContentSheet` (`src/components/games/report-content-sheet.tsx`, "use client"):
  `{ open: boolean; onClose(): void; targets: readonly { wordId: string | null; sentenceId: string | null; en: string; pt: string }[];
  stageId: string | null; gameCode: string }` — Dialog (no mobile já abre como sheet inferior) "Reportar erro nesta palavra"; com mais de
  um alvo começa por "Qual palavra?". Chama `reportContentAction` (`src/lib/games/report-actions.ts`, "use server") → RPC `report_content`.

### 7.7 Do .3 (1º passo)
- `src/lib/achievements.ts`: `ACHIEVEMENTS: readonly { code: string; title: string; criterion: string }[]` (10, ordem do banco
  `sort_order`, textos de `docs/design/ux/perfil-configuracoes.md` › "as 10 conquistas") + `achievementArt(code, unlocked)` →
  `/brand/achievements/<code>-<unlocked|locked>.svg` + `findAchievement(code)`.
- `StatCard` (`src/components/ui/stat-card.tsx`): `{ icon: ReactNode; value: ReactNode; label: string; className? }` (componentes.md › StatCard),
  usado no Perfil (.3) e no resultado da etapa (.1).

### 7.8 Do .3
- `src/lib/games/timer-preference.ts`: preferência por aparelho "Mais tempo nos jogos com cronômetro" (`"default" | "double" | "off"`, chave
  `bt-game-timer`), `readGameTimerPreference()`, `writeGameTimerPreference(v)`; UI em Configurações. Só o quiz lê.

---

## 8. Leituras do servidor (o .1 cria em `src/lib/study/`; "server-only")

O .2 usa no hub Jogos. Assinaturas mínimas:
```ts
export type StudyStage = { id: string; key: string; position: number; title: string; unlocked: boolean; completed: boolean;
  gamesCompleted: number; gameTypesCompleted: GameSlug[]; compatibleGames: GameSlug[] };
export type StudyLevel = { id: string; code: string; position: number; cefr: string; title: string; description: string; stages: StudyStage[] };
export async function getStudyPath(): Promise<{ ok: true; levels: StudyLevel[] } | { ok: false; message: string }>;
```
(conta banida → `handleAccountBanned()`; códigos do banco convertidos para slug.)

---

## 9. Rotas (todas sob prefixos já protegidos no proxy)

| Rota | Grupo | Dono |
|---|---|---|
| `/estudar` (trilha), `/estudar/etapa/[etapaId]`, `/revisao` | `(app)/(main)` | .1 |
| `/estudar/etapa/[etapaId]/jogar/[slug]`, `/estudar/etapa/[etapaId]/resultado`, `/revisao/jogar`, `/jogos/[slug]/jogar?etapa=<id>` | `(app)/(focus)` (modo foco, sem BottomNav/AppHeader) | .1 |
| `/jogos` (hub), `/jogos/[slug]` (escolher etapa) | `(app)/(main)` | .2 |
| `/inicio`, `/perfil`, `/perfil/conquistas`, `/perfil/configuracoes` (seção Jogos) | `(app)/(main)` | .3 |

O .1 registra em `app-routes.ts` as sub-rotas com voltar: `/revisao` ("Revisão" → `/estudar`), `/estudar/etapa/[id]` (título da etapa),
`/jogos/[slug]` (nome do jogo → `/jogos`), `/perfil/conquistas` ("Conquistas" → `/perfil`). Nas sub-rotas o `h1` é o do header
(a página não repete). O .1 documenta no próprio relatório como uma página passa um título dinâmico.

---

## 10. Coordenação de execução (as três frentes rodam ao mesmo tempo no mesmo diretório)

- **Servidor de dev compartilhado na porta 3000.** Antes de subir, teste `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/`;
  se responder, reuse. Se não, suba `pnpm dev --port 3000` em segundo plano. Nunca mate um servidor que você não subiu.
- **Só o .2 roda `pnpm build`/`pnpm start`** (porta 3100, para o E2E), e só no fim, quando `pnpm typecheck` estiver limpo. Os outros não.
- Lint/format **só nos seus caminhos**: `pnpm exec eslint <caminhos> --max-warnings=0` e `pnpm exec prettier --check <caminhos>`.
  `pnpm typecheck` e `pnpm test` são globais: erro em arquivo de outra frente → anote no relatório, não edite.
- Cobertura: `pnpm exec vitest run --coverage --coverage.provider=v8 --coverage.include="src/games/**/logic.ts" <seus testes>` (≥ 80 % de
  linhas e de branches em cada `logic.ts` seu).
- Login local: Supabase em `http://127.0.0.1:55321` (`.env.local` já existe). Crie um aluno de teste pelo próprio `/cadastrar`
  (confirmação de e-mail desligada) e conclua o onboarding; ou use o seed (`supabase/seed.sql`, senha local documentada lá). Não grave senhas
  no relatório.
- Nada de commit. Nada fora do seu escopo. Dúvida de contrato → siga este arquivo e registre.
