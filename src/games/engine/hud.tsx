import type { ReactNode } from "react";

import { BrandImage, IllustratedIcon } from "@/components/ui/brand-image";
import { IconButton } from "@/components/ui/icon-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils/cn";

import { MAX_LIVES } from "./logic";

/**
 * 5 corações (componentes.md › LivesBar). Ícone de gamificação (grade 40): 24 px no celular, onde o HUD de 360 px
 * só comporta 5 × 24 (jogos/README.md › Medidas do HUD), e 40 px (1×) a partir de `sm`.
 */
export function LivesBar({ lives, className }: { lives: number; className?: string }) {
  const safe = Math.max(0, Math.min(MAX_LIVES, lives));
  return (
    <div
      role="img"
      aria-label={`Vidas: ${safe} de ${MAX_LIVES}`}
      data-lives={safe}
      className={cn("flex items-center gap-1", className)}
    >
      {Array.from({ length: MAX_LIVES }, (_, i) => {
        const full = i < safe;
        const src = `/brand/icons/gamification/heart-${full ? "full" : "empty"}`;
        return (
          <span key={i} data-heart={full ? "full" : "empty"} className="inline-flex">
            <BrandImage
              src={`${src}.svg`}
              darkSrc={`${src}-on-dark.svg`}
              width={40}
              height={40}
              imageClassName="size-6 sm:size-icon-lg"
            />
          </span>
        );
      })}
    </div>
  );
}

/** "Combo ×k" a partir de 2 acertos seguidos; some no erro (componentes.md › ComboMeter). */
export function ComboMeter({ combo }: { combo: number }) {
  if (combo < 2) return <span aria-hidden="true" className="min-w-0" />;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-(--bt-badge-xp-bg) px-2 py-0.5 type-number-sm text-(--bt-badge-xp-fg)">
      <BrandImage
        src="/brand/icons/gamification/lightning.svg"
        darkSrc="/brand/icons/gamification/lightning-on-dark.svg"
        width={40}
        height={40}
        imageClassName="size-6"
      />
      Combo ×{combo}
    </span>
  );
}

export type GameHudProps = {
  lives: number;
  done: number;
  total: number;
  progressLabel: string;
  combo: number;
  /** segundos restantes do item (só Quiz) ou null */
  timer: number | null;
  timerMax: number | null;
  onPause(): void;
  onInfo(): void;
  pauseDisabled?: boolean;
  /** extra à direita da linha 1 (ex.: âncora do Lottie de coração) */
  livesSlot?: ReactNode;
};

/** GameHUD (jogos/README.md › Layout): `header aria-label="Status da partida"` com 2 linhas. */
export function GameHud({
  lives,
  done,
  total,
  progressLabel,
  combo,
  timer,
  timerMax,
  onPause,
  onInfo,
  pauseDisabled = false,
  livesSlot,
}: GameHudProps) {
  return (
    <header aria-label="Status da partida" className="flex flex-col gap-2 pt-2">
      <div className="flex items-center gap-2">
        <IconButton
          label="Pausar"
          variant="secondary"
          onClick={onPause}
          disabled={pauseDisabled}
          data-game-pause=""
        >
          <IllustratedIcon path="actions/pause" size={32} />
        </IconButton>
        <div className="relative">
          <LivesBar lives={lives} />
          {livesSlot}
        </div>
        <div className="flex-1" />
        {timer !== null && timerMax ? (
          <span
            className="inline-flex min-w-0 items-center type-number-sm text-fg"
            aria-label={`Tempo: ${timer} segundos`}
          >
            0:{String(Math.max(0, timer)).padStart(2, "0")}
          </span>
        ) : null}
        <IconButton label="Regra do jogo" glyph="info" onClick={onInfo} disabled={pauseDisabled} />
      </div>
      <div className="flex min-h-8 items-center gap-2">
        {timer !== null && timerMax ? (
          <ProgressBar
            value={timer}
            max={timerMax}
            variant="timer"
            label="Tempo do item"
            valueText={`${timer} segundos`}
            className="flex-1"
          />
        ) : (
          <ProgressBar
            value={done}
            max={total}
            label="Progresso da partida"
            valueText={`Item ${Math.min(done + 1, total)} de ${total}`}
            className="flex-1"
          />
        )}
        <span aria-hidden="true" className="shrink-0 type-number-sm text-fg">
          {progressLabel}
        </span>
        <ComboMeter combo={combo} />
      </div>
    </header>
  );
}
