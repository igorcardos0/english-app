"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { IllustratedIcon, Mascot } from "@/components/ui/brand-image";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { IconLink } from "@/components/ui/icon-button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { LottieEffect } from "@/components/ui/lottie-effect";
import { StatCard } from "@/components/ui/stat-card";
import { CelebrationQueue } from "@/games/engine/celebrations";
import { summarizeStageRun, type Celebration } from "@/games/engine/logic";
import { clearStageRun, readStageRun } from "@/games/engine/storage";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

export type StageResultRebuildData = {
  xp: number;
  perfectGames: number;
  streakDays: number;
  goal: { minutesToday: number; goalMinutes: number; reached: boolean } | null;
};

export type StageResultViewProps = {
  stageId: string;
  stagePosition: number;
  levelPosition: number;
  wordCount: number;
  /** próxima etapa da trilha (null = fim da trilha) */
  next: { id: string; position: number; levelPosition: number } | null;
  /** reconstrução pelo servidor (aluno recarregou a página) */
  rebuild: StageResultRebuildData | null;
};

type View = {
  source: "run" | "rebuild";
  xp: number;
  perfectGames: number;
  streakDays: number;
  goal: StageResultRebuildData["goal"];
  dailyCapReached: boolean;
  celebrations: Celebration[];
};

/** Conta de 0 ao total em duration.slow (movimento reduzido ou reconstrução: número final). */
function useCount(target: number | null, animate: boolean): number | null {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (target === null) return;
    if (!animate || target <= 0) {
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 320);
      setValue(Math.round(target * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, animate]);
  return target === null ? null : (value ?? 0);
}

/**
 * Resultado da etapa (estudar.md › Resultado da etapa e fila de celebrações). Usa os payloads das 3 partidas guardados
 * no sessionStorage (uma vez: depois de lidos são apagados); recarregou → números reconstruídos pelo servidor, sem Lottie.
 */
export function StageResultView({
  stageId,
  stagePosition,
  levelPosition,
  wordCount,
  next,
  rebuild,
}: StageResultViewProps) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [view, setView] = useState<View | null>(null);
  const [queueDone, setQueueDone] = useState(false);
  const readRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (readRef.current) return;
    readRef.current = true;
    const summary = summarizeStageRun(readStageRun(stageId));
    clearStageRun(stageId);
    const next: View = summary.completed
      ? {
          source: "run",
          // XP e perfeitas: o servidor tem as 3 partidas da etapa (mesmo as jogadas em outra aba/aparelho).
          xp: rebuild ? Math.max(rebuild.xp, summary.xp) : summary.xp,
          perfectGames: rebuild
            ? Math.max(rebuild.perfectGames, summary.perfectGames)
            : summary.perfectGames,
          streakDays: summary.streakDays,
          goal: summary.goal,
          dailyCapReached: summary.dailyCapReached,
          celebrations: summary.celebrations,
        }
      : {
          source: "rebuild",
          xp: rebuild?.xp ?? 0,
          perfectGames: rebuild?.perfectGames ?? 0,
          streakDays: rebuild?.streakDays ?? 0,
          goal: rebuild?.goal ?? null,
          dailyCapReached: false,
          celebrations: [],
        };
    // Lido uma vez do sessionStorage do aparelho (não existe no servidor).
    setView(next);
  }, [rebuild, stageId]);

  useEffect(() => {
    if (view) headingRef.current?.focus();
  }, [view]);

  const live = view?.source === "run";
  const xp = useCount(view ? view.xp : null, live && !reducedMotion);

  if (!view) {
    return (
      <div aria-busy="true" className="flex flex-1 items-center justify-center">
        <span className="sr-only">Carregando…</span>
      </div>
    );
  }

  // StatCard: número curto no valor, contexto no rótulo ("7/10" + "min hoje · meta do dia").
  const goalStat = view.goal
    ? view.goal.reached
      ? {
          value: <Icon name="check" size="lg" className="text-fg-success" />,
          label: "Meta do dia batida",
        }
      : {
          value: `${view.goal.minutesToday}/${view.goal.goalMinutes}`,
          label: "min hoje · meta do dia",
        }
    : null;
  const nextLabel = next
    ? next.levelPosition !== levelPosition
      ? `Nível ${next.levelPosition} liberado!`
      : `Etapa ${next.position} liberada`
    : null;

  return (
    <section
      aria-labelledby="etapa-concluida"
      className="mx-auto flex w-full max-w-dialog flex-col items-center gap-4 py-4 text-center"
    >
      <div className="flex w-full justify-end">
        <IconLink href="/estudar" label="Fechar e voltar para a trilha" glyph="close" />
      </div>
      <div className="relative flex size-art-lg items-center justify-center">
        {live ? <LottieEffect name="bit-confetti" size="lg" className="absolute inset-0" /> : null}
        <Mascot pose="trophy" size="lg" />
      </div>
      <h1 id="etapa-concluida" ref={headingRef} tabIndex={-1} className="type-h1 text-fg">
        Etapa {stagePosition} concluída!
      </h1>
      <p className="type-body text-fg-muted">
        Nível {levelPosition} · {wordCount} palavras novas
      </p>
      <p role="status" className="sr-only">
        {`Etapa ${stagePosition} concluída. Você ganhou ${view.xp} XP. Sequência de ${view.streakDays} ${view.streakDays === 1 ? "dia" : "dias"}.`}
      </p>

      <Card aria-labelledby="resumo-etapa" className="w-full text-left">
        <h2 id="resumo-etapa" className="sr-only">
          Resumo
        </h2>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <StatCard
            icon={<IllustratedIcon path="gamification/xp-coin" size={40} />}
            value={`+${xp ?? view.xp} XP`}
            label="XP da etapa"
          />
          <StatCard
            icon={<IllustratedIcon path="gamification/streak-flame" size={40} />}
            value={view.streakDays}
            label={view.streakDays === 1 ? "dia seguido" : "dias seguidos"}
          />
          {goalStat ? (
            <StatCard
              icon={<IllustratedIcon path="gamification/star" size={40} />}
              value={goalStat.value}
              label={goalStat.label}
            />
          ) : null}
          {view.perfectGames > 0 ? (
            <StatCard
              icon={<IllustratedIcon path="gamification/trophy" size={40} />}
              value={view.perfectGames}
              label={view.perfectGames === 1 ? "partida perfeita" : "partidas perfeitas"}
            />
          ) : null}
        </div>
      </Card>

      {view.dailyCapReached ? (
        <InlineAlert variant="info" className="w-full text-left">
          Você chegou ao limite de XP de hoje. Pode continuar jogando para praticar; o XP volta
          amanhã.
        </InlineAlert>
      ) : null}

      {next && nextLabel ? (
        <Card variant="highlight" className="flex w-full items-center gap-3 text-left">
          <span
            aria-hidden="true"
            className="inline-flex size-stage-node shrink-0 items-center justify-center rounded-pill border-pixel border-strong bg-brand type-number text-fg-on-brand shadow-pixel-brand"
          >
            {next.position}
          </span>
          <p className="type-title text-fg">{nextLabel}</p>
        </Card>
      ) : null}

      <div className="flex w-full flex-col gap-3">
        {next ? (
          <ButtonLink href={`/estudar/etapa/${next.id}`} fullWidth>
            Próxima etapa
          </ButtonLink>
        ) : null}
        <ButtonLink href="/estudar" fullWidth variant={next ? "ghost" : "primary"}>
          Voltar para a trilha
        </ButtonLink>
      </div>

      {view.celebrations.length > 0 && !queueDone ? (
        <CelebrationQueue
          queue={view.celebrations}
          noLottie={!live}
          onDone={({ seeAchievements }) => {
            setQueueDone(true);
            if (seeAchievements) router.push("/perfil/conquistas");
            // Ao fim da fila o foco volta ao título da etapa (a fila abriu antes dele receber o foco).
            else requestAnimationFrame(() => headingRef.current?.focus());
          }}
        />
      ) : null}
    </section>
  );
}
