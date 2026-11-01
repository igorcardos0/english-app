"use client";

// Motor comum dos 12 jogos (jogos/README.md › Motor comum; contrato O2-FE-02 §3 e §3.1).
// GamePlayer carrega o módulo do jogo (chunk próprio) e monta uma Match por tentativa (Reiniciar/Jogar de novo
// = nova semente + nova sessão). Toda a lógica de vidas/combo/itens é o reducer puro de ./logic.
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { ReportContentSheet, type ReportTarget } from "@/components/games/report-content-sheet";
import { IllustratedIcon } from "@/components/ui/brand-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { LottieEffect } from "@/components/ui/lottie-effect";
import { MascotBubble } from "@/components/ui/mascot-bubble";
import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";
import { loadGameModule } from "@/games/registry";
import type {
  FeedbackOptions,
  GameContent,
  GameEngineApi,
  GameItem,
  GameModule,
  GameRound,
  GameSlug,
  LottieName,
  MascotCue,
} from "@/games/engine/types";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { startGameSessionAction } from "@/lib/study/actions";
import type { XpSettings } from "@/lib/study/types";
import type { MascotPose } from "@/components/ui/brand-image";

import { GameHud } from "./hud";
import {
  END_DELAY_MS,
  MASCOT_PHRASES,
  buildCompletionPayload,
  correctAnnouncement,
  correctCount,
  createMatchState,
  fillCombo,
  isPerfect,
  livesText,
  matchReducer,
  minDurationMs,
  missedItemIds,
  pickPhrase,
  resolvedCount,
  submitWaitMs,
  wrongAnnouncement,
  type MatchAction,
  type MatchState,
} from "./logic";
import { exitHref, type PlayContext } from "./play-context";
import { createRng } from "./random";
import { ResultPanel } from "./result-panel";
import { getSubmitState, retrySubmit, submitResult, subscribeSubmit } from "./result-submitter";
import { countIntroPlay, shouldShowIntro } from "./storage";
import { useAnnouncer } from "./use-announcer";

export type GamePlayerProps = {
  slug: GameSlug;
  gameName: string;
  /** `game_types.code` (start_game_session e report) */
  gameCode: string;
  content: GameContent;
  /** limites do antifraude do jogo */
  timing: { minSeconds: number; minSecondsPerItem: number };
  xpSettings: XpSettings;
  ctx: PlayContext;
  /** "Escolher outra etapa" do estado "conteúdo insuficiente" */
  insufficientHref?: string;
};

function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] ?? 1;
}

/** Skeleton do HUD + tabuleiro (jogos/README.md › Estados › Carregando). */
function PlayerSkeleton() {
  return (
    <Skeleton className="flex-1 pt-2">
      <div className="flex items-center gap-2">
        <SkeletonBlock className="size-touch-target" />
        <SkeletonBlock className="h-6 w-36" />
      </div>
      <SkeletonBlock className="h-3 w-full" />
      <div className="grid flex-1 grid-cols-4 gap-2">
        {Array.from({ length: 12 }, (_, i) => (
          <SkeletonBlock key={i} className="aspect-2/3 w-full" />
        ))}
      </div>
    </Skeleton>
  );
}

/** Carrega o módulo do jogo e monta uma partida por tentativa. */
export function GamePlayer(props: GamePlayerProps) {
  const [mod, setMod] = useState<GameModule | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    // Código do jogo sob demanda (chunk próprio), não dado: carregar no cliente é o esperado.
    loadGameModule(props.slug)
      .then((m) => {
        if (alive) setMod(m);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [props.slug]);

  if (failed) {
    return (
      <ErrorState
        headingLevel={1}
        title="Não deu para começar a partida."
        action={
          <Button iconStart="refresh" onClick={() => window.location.reload()}>
            Tentar de novo
          </Button>
        }
      />
    );
  }
  if (!mod) return <PlayerSkeleton />;
  return <Match key={attempt} {...props} mod={mod} onRestart={() => setAttempt((a) => a + 1)} />;
}

type MatchProps = GamePlayerProps & { mod: GameModule; onRestart(): void };

type Speech = { cue: MascotCue | "combo" | "lastLife" | "end"; text: string; pose: MascotPose };

const CUE_POSE: Record<MascotCue, MascotPose> = {
  correct: "correct-answer",
  wrong: "wrong-answer-glitch",
  hint: "thinking",
  info: "happy",
};

type EffectState = { key: number; name: LottieName; x: number; y: number } | null;

type Session =
  | { status: "starting" }
  | { status: "ready"; id: string; startedAt: string; t0: number; startedAtMs: number }
  | { status: "error"; message: string };

type Overlay = "none" | "menu" | "rule" | "confirm-restart" | "confirm-exit" | "report";

function Match({
  slug,
  gameName,
  gameCode,
  content,
  timing,
  xpSettings,
  ctx,
  insufficientHref,
  mod,
  onRestart,
}: MatchProps) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [seed] = useState(randomSeed);
  // buildRound é puro e determinístico; a semente vem do motor (crypto.getRandomValues).
  const [round] = useState<GameRound | null>(() => mod.buildRound(content, seed));
  // Rodada nula = conteúdo insuficiente; senão a partida nasce na Intro com os itens da rodada.
  const [state, rawDispatch] = useReducer(matchReducer, round, (r: GameRound | null) =>
    matchReducer(
      createMatchState(),
      r ? { type: "ready", itemIds: r.items.map((i) => i.id) } : { type: "insufficient" },
    ),
  );
  const stateRef = useRef<MatchState>(state);
  const [session, setSession] = useState<Session>({ status: "starting" });
  const [overlay, setOverlay] = useState<Overlay>("none");
  // Match só monta no cliente (depois do import do jogo): ler o aparelho no inicializador é seguro.
  const [introOpen, setIntroOpen] = useState(() => round !== null && shouldShowIntro(slug));
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [instruction, setInstruction] = useState<string>("");
  const [effect, setEffect] = useState<EffectState>(null);
  const [timer, setTimerState] = useState<{ left: number; max: number } | null>(null);
  const [reportTargets, setReportTargets] = useState<readonly ReportTarget[]>([]);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const { text: liveText, announce } = useAnnouncer();

  const boardRef = useRef<HTMLDivElement>(null);
  const livesRef = useRef<HTMLDivElement>(null);
  const currentItemRef = useRef<string | null>(null);
  const lastPhrase = useRef<string | null>(null);
  const rngRef = useRef(createRng(seed ^ 0x9e3779b9));
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const effectKey = useRef(0);
  const startedRef = useRef(false);
  const submittedRef = useRef<string | null>(null);
  const resumeAfterOverlay = useRef(false);

  const items = useMemo(() => round?.items ?? [], [round]);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  /** Despacha mantendo `stateRef` em dia (chamadas seguidas no mesmo tique veem o estado novo). */
  const dispatch = useCallback((action: MatchAction): { prev: MatchState; next: MatchState } => {
    const prev = stateRef.current;
    const next = matchReducer(prev, action);
    stateRef.current = next;
    rawDispatch(action);
    return { prev, next };
  }, []);

  // ---------------- fala do Bit, Lottie ----------------

  const phrase = useCallback((list: readonly string[]) => {
    const p = pickPhrase(list, lastPhrase.current, rngRef.current);
    lastPhrase.current = p;
    return p;
  }, []);

  const showSpeech = useCallback((s: Speech) => {
    if (speechTimer.current) clearTimeout(speechTimer.current);
    setSpeech(s);
    speechTimer.current = setTimeout(() => setSpeech(null), 2400);
  }, []);

  const playEffect = useCallback((name: LottieName, anchor?: HTMLElement | null) => {
    const host = boardRef.current;
    let x = 0.5;
    let y = 0.5;
    if (host && anchor) {
      const h = host.getBoundingClientRect();
      const a = anchor.getBoundingClientRect();
      if (h.width > 0 && h.height > 0) {
        x = (a.left + a.width / 2 - h.left) / h.width;
        y = (a.top + a.height / 2 - h.top) / h.height;
      }
    }
    effectKey.current += 1;
    setEffect({ key: effectKey.current, name, x, y });
  }, []);

  // ---------------- API entregue ao tabuleiro (referência estável) ----------------

  const api = useMemo<GameEngineApi>(() => {
    const afterLifeLost = (next: MatchState, feedback?: FeedbackOptions) => {
      if (next.lives === 0) {
        playEffect("heart-break", livesRef.current);
      } else {
        playEffect("glitch-error", feedback?.anchor ?? null);
      }
    };

    return {
      resolveItem(itemId: string, correct: boolean, feedback?: FeedbackOptions) {
        const { prev, next } = dispatch({ type: "resolve", itemId, correct });
        if (next === prev) return;
        const item = itemsById.get(itemId);
        if (correct) {
          const comboUp = next.combo >= 3;
          const perfect = isPerfect(next);
          showSpeech(
            next.outcome === "won"
              ? {
                  cue: "end",
                  text: phrase(perfect ? MASCOT_PHRASES.perfect : MASCOT_PHRASES.won),
                  pose: perfect ? "excited" : "trophy",
                }
              : feedback?.say
                ? { cue: "correct", text: feedback.say, pose: CUE_POSE.correct }
                : comboUp
                  ? {
                      cue: "combo",
                      text: fillCombo(phrase(MASCOT_PHRASES.combo), next.combo),
                      pose: "excited",
                    }
                  : {
                      cue: "correct",
                      text: phrase(MASCOT_PHRASES.correct),
                      pose: CUE_POSE.correct,
                    },
          );
          announce(
            feedback?.announce ??
              `${correctAnnouncement(item?.en ?? "", item?.pt ?? "")}${comboUp ? ` Combo de ${next.combo}.` : ""}`,
          );
          playEffect("correct-answer", feedback?.anchor ?? null);
        } else {
          const lostLife = next.lives < prev.lives;
          const last = lostLife && next.lives === 1;
          showSpeech(
            feedback?.say
              ? { cue: "wrong", text: feedback.say, pose: CUE_POSE.wrong }
              : last
                ? {
                    cue: "lastLife",
                    text: phrase(MASCOT_PHRASES.lastLife),
                    pose: "sad-encouraging",
                  }
                : { cue: "wrong", text: phrase(MASCOT_PHRASES.wrong), pose: CUE_POSE.wrong },
          );
          announce(
            feedback?.announce ??
              `${wrongAnnouncement(feedback?.answer ?? item?.en ?? "", next.lives)}${last ? " Atenção: última vida." : ""}`,
          );
          if (lostLife) afterLifeLost(next, feedback);
          else playEffect("glitch-error", feedback?.anchor ?? null);
        }
      },
      loseLife(itemId: string | null, feedback?: FeedbackOptions) {
        const { prev, next } = dispatch({ type: "loseLife", itemId });
        if (next === prev) return;
        const last = next.lives === 1;
        showSpeech(
          feedback?.say
            ? { cue: "wrong", text: feedback.say, pose: CUE_POSE.wrong }
            : last
              ? { cue: "lastLife", text: phrase(MASCOT_PHRASES.lastLife), pose: "sad-encouraging" }
              : { cue: "wrong", text: phrase(MASCOT_PHRASES.wrong), pose: CUE_POSE.wrong },
        );
        announce(
          feedback?.announce ??
            `Errado. Você tem ${livesText(next.lives)}.${last ? " Atenção: última vida." : ""}`,
        );
        afterLifeLost(next, feedback);
      },
      breakCombo() {
        dispatch({ type: "breakCombo" });
      },
      announce(text: string) {
        announce(text);
      },
      say(cue: MascotCue, text: string) {
        if (cue === "info") {
          setInstruction(text);
          return;
        }
        showSpeech({ cue, text, pose: CUE_POSE[cue] });
      },
      effect(name: LottieName, anchor?: HTMLElement | null) {
        playEffect(name, anchor);
      },
      setCurrentItem(itemId: string | null) {
        currentItemRef.current = itemId;
      },
      openReport(itemIds?: readonly string[]) {
        const ids =
          itemIds && itemIds.length > 0
            ? itemIds
            : currentItemRef.current
              ? [currentItemRef.current]
              : [];
        const targets = ids
          .map((id) => itemsById.get(id))
          .filter((i): i is GameItem => Boolean(i))
          .map((i) => ({ wordId: i.wordId, sentenceId: i.sentenceId, en: i.en, pt: i.pt }));
        if (targets.length === 0) return;
        if (stateRef.current.phase === "playing") {
          dispatch({ type: "pause" });
          resumeAfterOverlay.current = true;
        }
        setReportTargets(targets);
        setOverlay("report");
      },
      setTimer(secondsLeft: number | null) {
        setTimerState((prev) =>
          secondsLeft === null
            ? null
            : { left: secondsLeft, max: prev && prev.max >= secondsLeft ? prev.max : secondsLeft },
        );
      },
      hintUsed() {
        dispatch({ type: "hint" });
      },
    };
  }, [announce, dispatch, itemsById, phrase, playEffect, showSpeech]);

  // ---------------- início: rodada → sessão → intro ----------------

  useEffect(() => {
    if (startedRef.current || !round) return;
    startedRef.current = true;
    const showIntro = introOpen;
    startGameSessionAction({ stageId: content.stageId, gameCode, mode: content.mode })
      .then((res) => {
        if (!res.ok) {
          setSession({ status: "error", message: res.message });
          return;
        }
        setSession({
          status: "ready",
          id: res.sessionId,
          startedAt: res.startedAt,
          t0: performance.now(),
          startedAtMs: Date.now(),
        });
        if (!showIntro) {
          countIntroPlay(slug);
          dispatch({ type: "start" });
          announce(`${gameName}. ${mod.rule} ${round.items.length} itens, 5 vidas.`);
        }
      })
      .catch(() => setSession({ status: "error", message: "Não deu para começar a partida." }));
    // Uma sessão por montagem (Reiniciar remonta a Match).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = useCallback(() => {
    if (session.status !== "ready") return;
    setIntroOpen(false);
    countIntroPlay(slug);
    dispatch({ type: "start" });
    announce(`${gameName}. ${mod.rule} ${items.length} itens, 5 vidas.`);
  }, [announce, dispatch, gameName, items.length, mod.rule, session.status, slug]);

  // ---------------- fim: 1,2 s depois da condição ----------------

  const finish = useCallback(() => {
    const { next } = dispatch({ type: "end" });
    if (!round || session.status !== "ready" || submittedRef.current === session.id) return;
    submittedRef.current = session.id;
    const elapsed = performance.now() - session.t0;
    setDurationSeconds(Math.round(elapsed / 1000));
    const payload = buildCompletionPayload(round, next);
    submitResult(
      {
        sessionId: session.id,
        slug,
        stageId: content.stageId,
        mode: content.mode,
        payload,
        startedAtMs: session.startedAtMs,
        savedAtMs: Date.now(),
        perfect: isPerfect(next),
      },
      // envio só depois do tempo mínimo do servidor (o aluno honesto e rápido nunca leva TOO_FAST)
      submitWaitMs(minDurationMs(timing, payload.items), elapsed),
    );
    if (next.outcome === "lost") announce("Acabaram as vidas. Sem XP nesta partida.");
  }, [announce, content.mode, content.stageId, dispatch, round, session, slug, timing]);

  useEffect(() => {
    if (state.outcome === null || state.phase === "ended") return;
    const t = setTimeout(finish, END_DELAY_MS);
    return () => clearTimeout(t);
  }, [finish, state.outcome, state.phase]);

  const sessionId = session.status === "ready" ? session.id : null;
  const submit = useSyncExternalStore(
    useCallback(
      (cb: () => void) => (sessionId ? subscribeSubmit(sessionId, cb) : () => {}),
      [sessionId],
    ),
    () => (sessionId ? getSubmitState(sessionId) : null),
    () => null,
  );

  // ---------------- pausa: Esc, ?, aba oculta, voltar do sistema ----------------

  const pause = useCallback(() => {
    if (stateRef.current.phase !== "playing" || stateRef.current.outcome !== null) return;
    dispatch({ type: "pause" });
    setOverlay("menu");
    announce("Jogo pausado.");
  }, [announce, dispatch]);

  const resume = useCallback(() => {
    setOverlay("none");
    if (stateRef.current.phase === "paused") {
      dispatch({ type: "resume" });
      announce("Jogo retomado.");
    }
  }, [announce, dispatch]);

  const openRule = useCallback(() => {
    if (stateRef.current.phase === "playing" && stateRef.current.outcome === null) {
      dispatch({ type: "pause" });
      resumeAfterOverlay.current = true;
    }
    setOverlay("rule");
  }, [dispatch]);

  const closeOverlay = useCallback(() => {
    setOverlay("none");
    if (resumeAfterOverlay.current) {
      resumeAfterOverlay.current = false;
      if (stateRef.current.phase === "paused") dispatch({ type: "resume" });
    }
  }, [dispatch]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], dialog")) return;
      if (event.key === "Escape") {
        if (stateRef.current.phase === "playing") {
          event.preventDefault();
          pause();
        }
      } else if (event.key === "?") {
        if (stateRef.current.phase === "playing" || stateRef.current.phase === "intro") {
          event.preventDefault();
          openRule();
        }
      }
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") pause();
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [openRule, pause]);

  // Entrada de guarda no histórico: o voltar do sistema abre/fecha a pausa (navegacao.md §5);
  // no resultado, volta para a etapa (nunca para dentro da partida concluída).
  const overlayRef = useRef(overlay);
  useEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);
  const exit = exitHref(slug, ctx);
  useEffect(() => {
    window.history.pushState({ btGameGuard: true }, "");
    function onPop() {
      const phase = stateRef.current.phase;
      if (phase === "ended" || phase === "insufficient") {
        router.replace(exit);
        return;
      }
      window.history.pushState({ btGameGuard: true }, "");
      if (overlayRef.current !== "none") {
        if (overlayRef.current === "menu") resume();
        else if (overlayRef.current === "confirm-exit" || overlayRef.current === "confirm-restart")
          setOverlay("menu");
        else closeOverlay();
      } else if (phase === "playing") {
        pause();
      }
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [closeOverlay, exit, pause, resume, router]);

  // ---------------- render ----------------

  if (state.phase === "insufficient") {
    return (
      <EmptyState
        mascot="surprised"
        headingLevel={1}
        title={`Esta etapa não tem palavras suficientes para ${gameName}.`}
        description="Escolha outra etapa ou outro jogo."
        action={
          <>
            <ButtonLink href={insufficientHref ?? exit}>Escolher outra etapa</ButtonLink>
            <ButtonLink href={exit} variant="ghost">
              Voltar
            </ButtonLink>
          </>
        }
      />
    );
  }

  if (session.status === "error") {
    return (
      <ErrorState
        headingLevel={1}
        title="Não deu para começar a partida."
        description={session.message}
        action={
          <>
            <Button iconStart="refresh" onClick={onRestart}>
              Tentar de novo
            </Button>
            <ButtonLink href={exit} variant="ghost">
              Voltar
            </ButtonLink>
          </>
        }
      />
    );
  }

  if (!round) return <PlayerSkeleton />;

  if (state.phase === "ended" && state.outcome) {
    const missed = missedItemIds(round, state)
      .map((id) => itemsById.get(id))
      .filter((i): i is GameItem => Boolean(i));
    const payload = buildCompletionPayload(round, state);
    return (
      <>
        <ResultPanel
          slug={slug}
          ctx={ctx}
          outcome={state.outcome}
          perfect={isPerfect(state)}
          correct={correctCount(state)}
          wrong={payload.wrong}
          items={items.length}
          maxCombo={state.maxCombo}
          missed={missed}
          submit={submit}
          xpSettings={xpSettings}
          durationSeconds={durationSeconds}
          reducedMotion={reducedMotion}
          onReport={(ids) => api.openReport(ids)}
          onPlayAgain={onRestart}
          onRetrySubmit={() => {
            if (session.status === "ready") retrySubmit(session.id);
          }}
        />
        <ReportContentSheet
          open={overlay === "report"}
          onClose={closeOverlay}
          targets={reportTargets}
          stageId={content.stageId}
          gameCode={gameCode}
        />
      </>
    );
  }

  const inactive =
    state.phase !== "playing" || state.outcome !== null || overlay !== "none" || introOpen;
  const paused = state.phase === "paused";
  const total = items.length;
  const done = resolvedCount(state);
  const progressLabel = mod.progressLabel ? mod.progressLabel(done, total) : `${done}/${total}`;
  const Board = mod.Board;
  const bubbleText = speech?.text ?? instruction;
  const bubblePose: MascotPose = speech?.pose ?? (state.lives === 1 ? "sad-encouraging" : "happy");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <GameHud
        lives={state.lives}
        done={done}
        total={total}
        progressLabel={progressLabel}
        combo={state.combo}
        timer={timer?.left ?? null}
        timerMax={timer?.max ?? null}
        onPause={pause}
        onInfo={openRule}
        pauseDisabled={state.phase !== "playing" || state.outcome !== null}
        livesSlot={
          <div ref={livesRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
        }
      />
      <h1 className="sr-only">{gameName}</h1>
      <div aria-live="polite" className="sr-only">
        {liveText}
      </div>

      <div
        ref={boardRef}
        data-game-board=""
        aria-hidden={paused || undefined}
        className={paused ? "invisible relative flex-1 py-3" : "relative flex flex-1 flex-col py-3"}
      >
        {/* O tabuleiro monta já com a rodada (inativo até "Começar"): sem troca esqueleto → tabuleiro, sem CLS. */}
        <Board
          round={round}
          api={api}
          inactive={inactive}
          lives={state.lives}
          reducedMotion={reducedMotion}
          mode={content.mode}
        />
        {effect ? (
          <span
            key={effect.key}
            aria-hidden="true"
            className="pointer-events-none absolute z-(--bt-z-raised) -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${effect.x * 100}%`, top: `${effect.y * 100}%` }}
          >
            <LottieEffect name={effect.name} size="sm" onComplete={() => setEffect(null)} />
          </span>
        ) : null}
        {introOpen ? (
          <IntroOverlay
            slug={slug}
            gameName={gameName}
            rule={mod.rule}
            ready={session.status === "ready"}
            onStart={begin}
          />
        ) : null}
      </div>

      {/* Faixa do Bit: altura fixa (sem CLS); o texto real vai para a região aria-live. */}
      <div aria-hidden="true" className="flex h-24 shrink-0 items-center overflow-hidden">
        {bubbleText ? (
          <MascotBubble pose={bubblePose} className="w-full">
            {bubbleText}
          </MascotBubble>
        ) : null}
      </div>

      <PauseLayer
        overlay={overlay}
        hasTimer={timer !== null}
        gameName={gameName}
        rule={mod.rule}
        onResume={resume}
        onCloseRule={closeOverlay}
        onAskRestart={() => setOverlay("confirm-restart")}
        onAskExit={() => setOverlay("confirm-exit")}
        onBackToMenu={() => setOverlay("menu")}
        onRestart={onRestart}
        onExit={() => router.replace(exit)}
        onReport={() => {
          const id = currentItemRef.current ?? items[0]?.id ?? null;
          const item = id ? itemsById.get(id) : undefined;
          if (!item) return;
          setReportTargets([
            { wordId: item.wordId, sentenceId: item.sentenceId, en: item.en, pt: item.pt },
          ]);
          setOverlay("report");
        }}
      />
      <ReportContentSheet
        open={overlay === "report"}
        onClose={() => {
          if (resumeAfterOverlay.current) closeOverlay();
          else setOverlay(stateRef.current.phase === "paused" ? "menu" : "none");
        }}
        targets={reportTargets}
        stageId={content.stageId}
        gameCode={gameCode}
      />
    </div>
  );
}

function IntroOverlay({
  slug,
  gameName,
  rule,
  ready,
  onStart,
}: {
  slug: GameSlug;
  gameName: string;
  rule: string;
  ready: boolean;
  onStart(): void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ready) buttonRef.current?.focus();
  }, [ready]);
  return (
    // Ancorada no topo do tabuleiro (não centralizada): a altura do tabuleiro não move o cartão (CLS).
    <div className="absolute inset-0 z-(--bt-z-raised) flex items-start justify-center bg-canvas/95 p-4 pt-8">
      <div
        role="group"
        aria-labelledby="intro-titulo"
        className="flex w-full max-w-dialog flex-col items-center gap-4 rounded-(--bt-card-radius) border-hairline border-(--bt-card-border) bg-(--bt-card-bg) p-(--bt-card-padding) text-center shadow-pixel-md"
      >
        <IllustratedIcon path={`games/game-${slug}`} size={64} />
        <h2 id="intro-titulo" className="type-h2 text-fg">
          {gameName}
        </h2>
        <p className="type-body text-fg">{rule}</p>
        <button
          ref={buttonRef}
          type="button"
          onClick={onStart}
          disabled={!ready}
          aria-busy={!ready || undefined}
          className="inline-flex min-h-(--bt-button-height) w-full items-center justify-center rounded-(--bt-button-radius) border-pixel border-(--bt-button-primary-border) bg-(--bt-button-primary-bg) px-5 type-button text-(--bt-button-primary-fg) shadow-(--bt-button-primary-shadow) hover:bg-(--bt-button-primary-bg-hover) disabled:cursor-progress disabled:bg-disabled disabled:text-fg-disabled disabled:shadow-none"
        >
          Começar
        </button>
      </div>
    </div>
  );
}

type PauseLayerProps = {
  overlay: Overlay;
  hasTimer: boolean;
  gameName: string;
  rule: string;
  onResume(): void;
  onCloseRule(): void;
  onAskRestart(): void;
  onAskExit(): void;
  onBackToMenu(): void;
  onRestart(): void;
  onExit(): void;
  onReport(): void;
};

/** Dialog "Pausado" + confirmações de Reiniciar/Sair + regra do jogo (jogos/README.md › HUD e pausa). */
function PauseLayer({
  overlay,
  hasTimer,
  gameName,
  rule,
  onResume,
  onCloseRule,
  onAskRestart,
  onAskExit,
  onBackToMenu,
  onRestart,
  onExit,
  onReport,
}: PauseLayerProps): ReactNode {
  return (
    <>
      <Dialog
        open={overlay === "menu"}
        onClose={onResume}
        title="Pausado"
        description={hasTimer ? "O cronômetro está parado." : undefined}
        hideCloseButton
      >
        <div className="flex flex-col gap-3">
          <Button fullWidth onClick={onResume} data-autofocus="">
            Continuar
          </Button>
          <Button fullWidth variant="secondary" iconStart="refresh" onClick={onAskRestart}>
            Reiniciar
          </Button>
          <Button fullWidth variant="ghost" iconStart="flag" onClick={onReport}>
            Reportar erro no conteúdo
          </Button>
          <Button fullWidth variant="ghost" iconStart="arrow-left" onClick={onAskExit}>
            Sair do jogo
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={overlay === "rule"}
        onClose={onCloseRule}
        title={gameName}
        footer={
          <Button onClick={onCloseRule} data-autofocus="">
            Continuar
          </Button>
        }
      >
        <p className="type-body text-fg">{rule}</p>
      </Dialog>
      <ConfirmDialog
        open={overlay === "confirm-restart"}
        onCancel={onBackToMenu}
        onConfirm={onRestart}
        title="Reiniciar a partida?"
        description="Você volta ao começo com 5 vidas."
        confirmLabel="Reiniciar"
        confirmVariant="primary"
      />
      <ConfirmDialog
        open={overlay === "confirm-exit"}
        onCancel={onBackToMenu}
        onConfirm={onExit}
        title="Sair do jogo?"
        description="O progresso desta partida será perdido."
        cancelLabel="Continuar jogando"
        confirmLabel="Sair sem salvar"
      />
    </>
  );
}
