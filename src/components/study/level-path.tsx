import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { BrandImage, Mascot } from "@/components/ui/brand-image";
import { Icon } from "@/components/ui/icon";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { StudyLevel, StudyStage } from "@/lib/study/normalize";
import { cn } from "@/lib/utils/cn";

import { CollapsibleStages } from "./collapsible-stages";
import { LockedStageNode } from "./locked-stage-node";

export type StageNodeState = "locked" | "available" | "in_progress" | "completed";

export function stageNodeState(stage: StudyStage): StageNodeState {
  if (stage.completed) return "completed";
  if (!stage.unlocked) return "locked";
  return stage.gamesCompleted > 0 ? "in_progress" : "available";
}

const STATE_TEXT: Record<StageNodeState, string> = {
  locked: "bloqueada",
  available: "disponível",
  in_progress: "em andamento",
  completed: "concluída",
};

/** "Etapa 5 do Nível 2, disponível, 1 de 3 jogos feitos" (estudar.md › Acessibilidade). */
export function stageNodeLabel(stage: StudyStage, levelPosition: number): string {
  const state = stageNodeState(stage);
  const base = `Etapa ${stage.position} do Nível ${levelPosition}, ${STATE_TEXT[state]}`;
  if (state === "available" || state === "in_progress") {
    return `${base}, ${Math.min(stage.gamesCompleted, 3)} de 3 jogos feitos`;
  }
  return base;
}

/** Coluna virtual (1..3) do zigue-zague: esquerda, centro, direita, centro… */
export function zigzagColumn(index: number): 1 | 2 | 3 {
  const cycle = [1, 2, 3, 2] as const;
  return cycle[index % cycle.length] ?? 1;
}

const COL_START: Record<1 | 2 | 3, string> = {
  1: "col-start-1",
  2: "col-start-2",
  3: "col-start-3",
};

/** Anel segmentado (1/3, 2/3) em volta do nó em andamento. */
function ProgressRingSegments({ done }: { done: number }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const seg = c / 3;
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1 size-[calc(100%+var(--bt-space-2))] -rotate-90"
    >
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="4"
          stroke={i < done ? "var(--bt-progress-fill)" : "var(--bt-progress-track)"}
          strokeDasharray={`${seg - 4} ${c - seg + 4}`}
          strokeDashoffset={-i * seg}
        />
      ))}
    </svg>
  );
}

function NodeFace({ stage, state }: { stage: StudyStage; state: StageNodeState }) {
  if (state === "locked") {
    return (
      <BrandImage
        src="/brand/icons/gamification/lock.svg"
        darkSrc="/brand/icons/gamification/lock-on-dark.svg"
        width={40}
        height={40}
      />
    );
  }
  if (state === "completed") return <Icon name="check" size="lg" />;
  return <span className="type-number">{stage.position}</span>;
}

const NODE_CLASS: Record<StageNodeState, string> = {
  locked: "bg-disabled text-fg-disabled",
  available: "bg-brand text-fg-on-brand shadow-pixel-brand",
  in_progress: "bg-brand text-fg-on-brand shadow-pixel-brand",
  completed: "bg-success text-fg-on-success",
};

export function StageNode({
  stage,
  levelPosition,
  current,
}: {
  stage: StudyStage;
  levelPosition: number;
  current: boolean;
}) {
  const state = stageNodeState(stage);
  const label = stageNodeLabel(stage, levelPosition);
  const face = (
    <>
      <NodeFace stage={stage} state={state} />
      {state === "in_progress" ? <ProgressRingSegments done={stage.gamesCompleted} /> : null}
    </>
  );
  const nodeClass = cn(
    "relative inline-flex size-stage-node items-center justify-center rounded-pill border-pixel border-strong",
    NODE_CLASS[state],
  );
  return (
    <div className="flex flex-col items-center gap-1">
      {current ? <Badge variant="brand">Você está aqui</Badge> : null}
      {state === "locked" ? (
        <LockedStageNode label={label} previousPosition={stage.position - 1} className={nodeClass}>
          {face}
        </LockedStageNode>
      ) : (
        <Link
          href={`/estudar/etapa/${stage.id}`}
          aria-label={label}
          aria-current={current ? "step" : undefined}
          data-current-stage={current ? "" : undefined}
          className={nodeClass}
        >
          {face}
        </Link>
      )}
      <span aria-hidden="true" className="type-caption text-fg-muted">
        Etapa {stage.position}
      </span>
    </div>
  );
}

/** Trilha pontilhada (decorativa) ligando os centros dos nós; o trecho concluído em success. */
function DottedTrail({ count, completed }: { count: number; completed: number }) {
  if (count < 2) return null;
  const point = (i: number) => `${zigzagColumn(i) * 2 - 1},${i * 10 + 5}`;
  const all = Array.from({ length: count }, (_, i) => point(i)).join(" ");
  const done = Array.from({ length: Math.min(count, Math.max(0, completed)) }, (_, i) =>
    point(i),
  ).join(" ");
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 6 ${count * 10}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <polyline
        points={all}
        fill="none"
        stroke="var(--bt-color-border-default)"
        strokeWidth="4"
        strokeDasharray="4 6"
        vectorEffect="non-scaling-stroke"
      />
      {completed > 1 ? (
        <polyline
          points={done}
          fill="none"
          stroke="var(--bt-color-bg-success)"
          strokeWidth="4"
          strokeDasharray="4 6"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  );
}

function StageList({
  level,
  currentStageId,
}: {
  level: StudyLevel;
  currentStageId: string | null;
}) {
  const completedPrefix = level.stages.findIndex((s) => !s.completed);
  const completed = completedPrefix === -1 ? level.stages.length : completedPrefix;
  return (
    <ol className="relative flex flex-col">
      <DottedTrail count={level.stages.length} completed={completed} />
      {level.stages.map((stage, i) => {
        const col = zigzagColumn(i);
        const current = stage.id === currentStageId;
        return (
          <li
            key={stage.id}
            className="relative grid h-28 grid-cols-3 items-center justify-items-center"
          >
            <div className={cn("row-start-1", COL_START[col])}>
              <StageNode stage={stage} levelPosition={level.position} current={current} />
            </div>
            {current ? (
              <div className={cn("row-start-1", COL_START[col === 3 ? 1 : 3])}>
                <Mascot pose="side" size="sm" />
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Um nível da trilha: `section` + `h2` "Nível N · A1" + ProgressBar + etapas em zigue-zague (componentes.md › LevelPath). */
export function LevelSection({
  level,
  previousLevelPosition,
  currentStageId,
}: {
  level: StudyLevel;
  previousLevelPosition: number | null;
  currentStageId: string | null;
}) {
  const total = level.stages.length;
  const done = level.stages.filter((s) => s.completed).length;
  const allDone = total > 0 && done === total;
  const locked = total > 0 && level.stages.every((s) => !s.unlocked);
  const headingId = `nivel-${level.position}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id={headingId} tabIndex={-1} className="type-h3 text-fg">
            Nível {level.position} · {level.cefr}
          </h2>
          <span className="shrink-0 type-number-sm text-fg-muted">
            {done}/{total} etapas
          </span>
        </div>
        {level.title ? <p className="type-body-sm text-fg-muted">{level.title}</p> : null}
        <ProgressBar
          value={done}
          max={total}
          variant={allDone ? "success" : "default"}
          label={`Etapas concluídas do Nível ${level.position}`}
          valueText={`${done} de ${total} etapas`}
        />
      </div>
      {locked ? (
        <p className="flex items-center gap-2 type-body-sm text-fg-muted">
          <Icon name="lock" />
          {previousLevelPosition
            ? `Conclua o Nível ${previousLevelPosition} para desbloquear`
            : "Nível bloqueado"}
        </p>
      ) : allDone ? (
        <CollapsibleStages summary={`Nível ${level.position} concluído`}>
          <StageList level={level} currentStageId={currentStageId} />
        </CollapsibleStages>
      ) : (
        <StageList level={level} currentStageId={currentStageId} />
      )}
    </section>
  );
}
