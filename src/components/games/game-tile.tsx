import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils/cn";

import styles from "./game-tile.module.css";

export type GameTileState =
  "back" | "front" | "selected" | "correct" | "wrong" | "hint" | "disabled";
export type GameTileShape = "card" | "cell" | "option";

export type GameTileProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  state: GameTileState;
  shape: GameTileShape;
  /** Face/rótulo do tile. Em `back` mostra o "?" pixel no lugar. */
  children?: ReactNode;
  /** Conteúdo extra no canto inferior (ex.: nº do par no Ligar pares). */
  corner?: ReactNode;
  /** Sem tremida (os tokens já zeram a duração com movimento reduzido; isto garante também no JS). */
  reducedMotion?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

const STATE: Record<GameTileState, string> = {
  back: "bg-(--bt-game-tile-back) text-(--bt-game-tile-back-fg)",
  front: "bg-(--bt-game-tile-front) text-(--bt-game-tile-front-fg)",
  selected:
    "bg-(--bt-game-tile-selected) text-(--bt-game-tile-front-fg) border-line-brand ring-(length:--bt-border-width-pixel) ring-line-brand ring-inset",
  correct: "bg-(--bt-game-tile-correct) text-(--bt-game-tile-state-fg)",
  wrong: "bg-(--bt-game-tile-wrong) text-(--bt-game-tile-state-fg)",
  hint: "border-dashed bg-warning-subtle text-fg",
  disabled: "bg-(--bt-game-tile-disabled) text-(--bt-game-tile-disabled-fg)",
};

const SHAPE: Record<GameTileShape, string> = {
  card: "flex-col rounded-md p-1 text-center",
  cell: "rounded-sm p-0 text-center type-number",
  option: "justify-start rounded-md px-3 py-2 pr-8 text-left",
};

/** Glifo de estado: feedback nunca só por cor (correct = check, wrong = close, selected = check). */
function StateGlyph({ state }: { state: GameTileState }) {
  if (state !== "correct" && state !== "wrong" && state !== "selected") return null;
  const glyph = state === "wrong" ? "close" : "check";
  return (
    <span
      aria-hidden="true"
      data-glyph={glyph}
      className={cn(
        "pointer-events-none absolute top-0.5 right-0.5 inline-flex",
        state === "selected" && "text-fg-brand",
      )}
    >
      <Icon name={glyph} />
    </span>
  );
}

/**
 * Célula/carta/opção de jogo (componentes.md › GameTile; contrato O2-FE-02 §7.1). Sempre um `<button>` ≥ size.touch-target.
 * O estado `disabled` usa `aria-disabled` (continua focável no roving tabindex e o rótulo explica); para tirar do Tab,
 * passe também o atributo `disabled` nativo.
 */
export function GameTile({
  state,
  shape,
  children,
  corner,
  reducedMotion = false,
  className,
  type = "button",
  ref,
  ...rest
}: GameTileProps) {
  return (
    <button
      ref={ref}
      type={type}
      data-state={state}
      data-shape={shape}
      {...rest}
      aria-disabled={state === "disabled" ? true : rest["aria-disabled"]}
      className={cn(
        "relative inline-flex min-h-touch-target min-w-touch-target items-center justify-center gap-1 border-pixel border-(--bt-game-tile-border) select-none",
        "transition-[background-color,color] duration-(--bt-duration-fast) ease-standard",
        "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed",
        STATE[state],
        SHAPE[shape],
        state === "wrong" && !reducedMotion && styles.shake,
        className,
      )}
    >
      {state === "back" ? (
        <span aria-hidden="true" className="font-display type-h2">
          ?
        </span>
      ) : (
        children
      )}
      {corner ? (
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 inline-flex">
          {corner}
        </span>
      ) : null}
      <StateGlyph state={state} />
    </button>
  );
}
