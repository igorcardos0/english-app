"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BrandImage, Mascot } from "@/components/ui/brand-image";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconButton } from "@/components/ui/icon-button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LottieEffect } from "@/components/ui/lottie-effect";
import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";
import type { GameItem, GameSlug } from "@/games/engine/types";
import type { XpSettings } from "@/lib/study/types";

import { CelebrationQueue } from "./celebrations";
import {
  buildCelebrationQueue,
  formatXpLine,
  resultLines,
  xpBreakdown,
  type MatchOutcome,
} from "./logic";
import { exitHref, nextSuggestedGame, type PlayContext } from "./play-context";
import type { SubmitState } from "./result-submitter";

export type ResultPanelProps = {
  slug: GameSlug;
  ctx: PlayContext;
  outcome: MatchOutcome;
  perfect: boolean;
  correct: number;
  wrong: number;
  items: number;
  maxCombo: number;
  missed: readonly GameItem[];
  submit: SubmitState | null;
  xpSettings: XpSettings;
  durationSeconds: number;
  reducedMotion: boolean;
  onReport(itemIds: readonly string[]): void;
  onPlayAgain(): void;
  onRetrySubmit(): void;
};

/** Conta de 0 até `value` em duration.slow (movimento reduzido: número final). */
function useCountUp(value: number | null, reducedMotion: boolean): number | null {
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (value === null) return;
    if (reducedMotion || value <= 0) {
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    const duration = 320;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reducedMotion]);
  return value === null ? null : (shown ?? 0);
}

function titleFor(ctx: PlayContext, outcome: MatchOutcome, perfect: boolean): string {
  if (outcome === "lost") return "Acabaram as vidas";
  if (ctx.mode === "review") return "Revisão feita!";
  return perfect ? "Partida perfeita!" : "Partida concluída!";
}

/**
 * Painel de fim de partida (jogos/README.md › ResultPanel; estudar.md › revisão). Acertos locais na hora;
 * XP do servidor quando chegar; envio com falha guardado e "Tentar de novo"; fila de celebrações.
 */
export function ResultPanel({
  slug,
  ctx,
  outcome,
  perfect,
  correct,
  wrong,
  items,
  maxCombo,
  missed,
  submit,
  xpSettings,
  durationSeconds,
  reducedMotion,
  onReport,
  onPlayAgain,
  onRetrySubmit,
}: ResultPanelProps) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [celebrationsDone, setCelebrationsDone] = useState(false);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const won = outcome === "won";
  const result = submit?.status === "done" ? submit.result : null;
  const pendingFailed = submit?.status === "failed" || submit?.status === "retrying";
  const calculating = submit === null || submit.status === "waiting" || submit.status === "sending";
  const xp = useCountUp(won && result ? result.xpAwarded : null, reducedMotion);
  const lines =
    won && result ? xpBreakdown(xpSettings, { correct, items, wrong }, result.xpAwarded) : [];
  const extraLines = result ? resultLines(result, durationSeconds) : [];
  const justCompleted = result?.stage?.justCompleted === true;
  const queue = result && !justCompleted ? buildCelebrationQueue([result]) : [];

  function go(href: string) {
    if (pendingFailed) setLeaveTo(href);
    else router.push(href);
  }

  // Resumo para leitor de tela (README › Acessibilidade › Fim).
  let status = "";
  if (!won) status = "Acabaram as vidas. Sem XP nesta partida.";
  else if (result) status = `Você ganhou ${result.xpAwarded} XP.`;
  else status = `Partida concluída. ${correct} de ${items} certas. Salvando…`;

  // Botões por modo.
  let primary: { label: string; onClick(): void } | null = null;
  let secondary: { label: string; onClick(): void } | null = null;
  if (!won) {
    primary = { label: "Tentar de novo", onClick: onPlayAgain };
    secondary =
      ctx.mode === "stage"
        ? { label: "Voltar à etapa", onClick: () => go(exitHref(slug, ctx)) }
        : ctx.mode === "free"
          ? { label: "Escolher outro jogo", onClick: () => go("/jogos") }
          : { label: "Voltar para Estudar", onClick: () => go("/estudar") };
  } else if (ctx.mode === "stage") {
    const completedNow = result?.stage?.gameTypesCompleted ?? [...ctx.completedBefore, slug];
    const next = nextSuggestedGame(ctx, completedNow, slug);
    if (justCompleted) {
      primary = {
        label: "Ver resultado da etapa",
        onClick: () => go(`/estudar/etapa/${ctx.stageId}/resultado`),
      };
    } else if (next && !ctx.stageCompletedBefore) {
      primary = {
        label: `Próximo jogo: ${next.name}`,
        onClick: () => go(`/estudar/etapa/${ctx.stageId}/jogar/${next.slug}`),
      };
    }
    secondary = { label: "Voltar à etapa", onClick: () => go(exitHref(slug, ctx)) };
    if (!primary) {
      primary = secondary;
      secondary = null;
    }
  } else if (ctx.mode === "free") {
    primary = { label: "Jogar de novo", onClick: onPlayAgain };
    secondary = { label: "Escolher outro jogo", onClick: () => go("/jogos") };
  } else {
    const remaining = Math.max(0, ctx.dueCount - items);
    primary =
      remaining > 0
        ? { label: `Revisar mais ${remaining}`, onClick: () => go("/revisao") }
        : { label: "Voltar para Estudar", onClick: () => go("/estudar") };
    secondary =
      remaining > 0 ? { label: "Voltar para Estudar", onClick: () => go("/estudar") } : null;
  }

  return (
    <section
      aria-labelledby="resultado-titulo"
      className="mx-auto flex w-full max-w-dialog flex-col items-center gap-4 py-4 text-center md:rounded-(--bt-card-radius) md:border-hairline md:border-(--bt-card-border) md:bg-(--bt-card-bg) md:p-(--bt-card-padding)"
    >
      <div className="relative flex size-art-lg items-center justify-center">
        {won && perfect && ctx.mode !== "review" ? (
          <LottieEffect name="bit-confetti" size="lg" className="absolute inset-0" />
        ) : null}
        {!won ? (
          <LottieEffect name="heart-break" size="md" className="absolute top-0 right-0" />
        ) : null}
        <Mascot pose={won ? (perfect ? "excited" : "trophy") : "sad-encouraging"} size="lg" />
      </div>
      <h1 id="resultado-titulo" ref={headingRef} tabIndex={-1} className="type-h1 text-fg">
        {titleFor(ctx, outcome, perfect)}
      </h1>
      <div className="flex flex-col gap-1 type-body text-fg-muted">
        {won ? (
          <p>
            {correct} de {items} certas
            {maxCombo >= 2 && ctx.mode !== "review" ? ` · Combo máx. ×${maxCombo}` : ""}
          </p>
        ) : (
          <>
            <p>
              Você acertou {correct} de {items}.
            </p>
            <p>Sem XP desta vez.</p>
          </>
        )}
        {won && ctx.mode === "review" ? <p>As que você errou voltam amanhã.</p> : null}
      </div>

      <p role="status" className="sr-only">
        {status}
      </p>

      {won ? (
        <div className="w-full rounded-md border-hairline border-default bg-surface p-4 text-left">
          {result ? (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-2 type-number-lg text-fg" aria-hidden="true">
                <BrandImage
                  src="/brand/icons/gamification/xp-coin.svg"
                  darkSrc="/brand/icons/gamification/xp-coin-on-dark.svg"
                  width={40}
                  height={40}
                />
                +{xp ?? result.xpAwarded} XP
                {reducedMotion ? null : <LottieEffect name="xp-coin-fly" size="sm" />}
              </p>
              <p className="sr-only">+{result.xpAwarded} XP</p>
              {lines.length > 0 ? (
                <dl className="flex flex-col gap-1 type-body-sm">
                  {lines.map((line) => (
                    <div key={line.label} className="flex justify-between gap-4">
                      <dt className="text-fg-muted">{line.label}</dt>
                      <dd className="type-number-sm text-fg">{formatXpLine(line)}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          ) : calculating ? (
            <Skeleton label="Calculando seu XP…" className="gap-2">
              <SkeletonBlock className="h-8 w-32" />
              <p aria-hidden="true" className="type-body-sm text-fg-muted">
                Calculando seu XP…
              </p>
            </Skeleton>
          ) : null}
          {submit?.status === "failed" || submit?.status === "retrying" ? (
            <InlineAlert
              variant="warning"
              role="alert"
              className="mt-2"
              action={
                <Button variant="secondary" iconStart="refresh" onClick={onRetrySubmit}>
                  Tentar de novo
                </Button>
              }
            >
              Não deu para salvar sua partida. Ela está guardada neste aparelho e será enviada
              quando a conexão voltar.
            </InlineAlert>
          ) : null}
          {submit?.status === "rejected" ? (
            <InlineAlert variant="warning" role="status" className="mt-2">
              {submit.message === "Rápido demais! Jogue com calma para ganhar XP."
                ? "Não deu para validar esta partida. Jogue de novo para ganhar XP."
                : submit.message}
            </InlineAlert>
          ) : null}
          {submit?.status === "discarded" ? (
            <InlineAlert variant="info" role="status" className="mt-2">
              {submit.message}
            </InlineAlert>
          ) : null}
        </div>
      ) : submit?.status === "failed" || submit?.status === "retrying" ? (
        <InlineAlert
          variant="warning"
          role="alert"
          className="w-full text-left"
          action={
            <Button variant="secondary" iconStart="refresh" onClick={onRetrySubmit}>
              Tentar de novo
            </Button>
          }
        >
          Não deu para salvar sua partida. Ela está guardada neste aparelho e será enviada quando a
          conexão voltar.
        </InlineAlert>
      ) : null}

      {result?.dailyCapReached && won ? (
        <InlineAlert variant="info" className="w-full text-left">
          Você chegou ao limite de XP de hoje. Continue praticando; o XP volta amanhã.
        </InlineAlert>
      ) : null}

      {extraLines.length > 0 ? (
        <ul className="flex w-full flex-col gap-2 text-left type-body-sm text-fg">
          {extraLines.map((line) => (
            <li key={line.kind} className="flex items-center gap-2">
              <BrandImage
                src={`/brand/icons/gamification/${line.kind === "streak" ? "streak-flame" : line.kind === "freeze" ? "streak-freeze" : "star"}.svg`}
                darkSrc={`/brand/icons/gamification/${line.kind === "streak" ? "streak-flame" : line.kind === "freeze" ? "streak-freeze" : "star"}-on-dark.svg`}
                width={40}
                height={40}
                imageClassName="size-6"
              />
              {line.text}
            </li>
          ))}
        </ul>
      ) : null}

      {missed.length > 0 ? (
        <div className="w-full rounded-md border-hairline border-default p-4 text-left">
          <h2 className="type-title text-fg">Palavras para reforçar ({missed.length})</h2>
          <ul className="mt-2 flex flex-col">
            {missed.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 border-b-hairline border-default py-1 last:border-b-0"
              >
                <span className="min-w-0 flex-1 type-body">
                  <span lang="en" className="font-bold">
                    {item.en}
                  </span>{" "}
                  — {item.pt}
                </span>
                <IconButton
                  glyph="flag"
                  label={`Reportar erro em ${item.en}`}
                  onClick={() => onReport([item.id])}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex w-full flex-col gap-3">
        {primary ? (
          <Button fullWidth onClick={primary.onClick}>
            {primary.label}
          </Button>
        ) : null}
        {secondary ? (
          <Button fullWidth variant="ghost" onClick={secondary.onClick}>
            {secondary.label}
          </Button>
        ) : null}
      </div>

      {queue.length > 0 && !celebrationsDone ? (
        <CelebrationQueue
          queue={queue}
          onDone={({ seeAchievements }) => {
            setCelebrationsDone(true);
            if (seeAchievements) go("/perfil/conquistas");
            // O Dialog abriu antes do foco ir para o título; ao fim da fila o foco volta ao painel.
            else requestAnimationFrame(() => headingRef.current?.focus());
          }}
        />
      ) : null}

      <ConfirmDialog
        open={leaveTo !== null}
        onCancel={() => setLeaveTo(null)}
        onConfirm={() => {
          const href = leaveTo;
          setLeaveTo(null);
          if (href) router.push(href);
        }}
        title="Sair agora?"
        description="Sua partida ainda não foi salva. Se sair agora, ela será enviada quando a conexão voltar."
        cancelLabel="Ficar"
        confirmLabel="Sair mesmo assim"
        confirmVariant="primary"
      />
    </section>
  );
}
