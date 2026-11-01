"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { GameTile } from "@/components/games/game-tile";
import { livesText } from "@/games/engine/logic";
import type { GameBoardProps } from "@/games/engine/types";
import { useRovingGrid } from "@/games/engine/use-roving-grid";

import {
  clearSelection,
  clearWrong,
  createMatchPairsState,
  nextRound,
  select,
  tileView,
  type MatchPairsData,
  type MatchPairsState,
  type Side,
} from "./logic";

/** Erro visível por duration.slow (320 ms) e transição curta entre rodadas. */
const WRONG_MS = 320;
const ROUND_TRANSITION_MS = 600;

const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥"];

/** Tabuleiro do Ligar pares (match-pairs.md): coluna Inglês × coluna Português, 2 rodadas. */
export function MatchPairsBoard({
  round,
  api,
  inactive,
  lives,
  reducedMotion,
}: GameBoardProps<MatchPairsData>) {
  const { data } = round;
  const items = useMemo(() => new Map(round.items.map((i) => [i.id, i])), [round.items]);
  const [state, setState] = useState<MatchPairsState>(createMatchPairsState);
  const stateRef = useRef(state);
  const tileRefs = useRef(new Map<string, HTMLButtonElement>());
  const [advancing, setAdvancing] = useState(false);
  const current = data.rounds[state.roundIndex];
  const left = current?.left ?? [];
  const right = current?.right ?? [];
  const rows = Math.max(left.length, right.length);

  const commit = useCallback((next: MatchPairsState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    if (inactive) commit(clearSelection(stateRef.current));
  }, [inactive, commit]);

  useEffect(() => {
    if (!state.wrong) return;
    const t = setTimeout(() => commit(clearWrong(stateRef.current)), WRONG_MS);
    return () => clearTimeout(t);
  }, [state.wrong, commit]);

  useEffect(() => {
    api.say("info", "Toque numa palavra e depois na tradução.");
  }, [api]);

  const roundCount = data.rounds.length;

  const choose = useCallback(
    (side: Side, itemId: string) => {
      if (inactive || advancing) return;
      const { state: next, event } = select(stateRef.current, data, side, itemId);
      commit(next);
      const anchor = tileRefs.current.get(`${side}:${itemId}`) ?? null;
      const item = items.get(itemId);
      switch (event.type) {
        case "selected":
          api.setCurrentItem(itemId);
          if (side === "en") {
            api.say("info", "Agora escolha a tradução.");
            api.announce(`${item?.en ?? ""} selecionado. Escolha a tradução.`);
          } else {
            api.say("info", "Agora escolha a palavra em inglês.");
            api.announce(`${item?.pt ?? ""} selecionado. Escolha a palavra em inglês.`);
          }
          break;
        case "deselected":
          api.say("info", "Toque numa palavra e depois na tradução.");
          break;
        case "match": {
          const faltam =
            event.remaining === 1
              ? "Falta 1."
              : event.remaining > 1
                ? `Faltam ${event.remaining}.`
                : "";
          api.resolveItem(event.itemId, true, {
            announce: `Certo! ${item?.en ?? ""}, ${item?.pt ?? ""}.${faltam ? ` ${faltam}` : ""}`,
            anchor,
          });
          api.say("info", "Toque numa palavra e depois na tradução.");
          if (event.roundDone && next.roundIndex + 1 < roundCount) {
            setAdvancing(true);
            setTimeout(() => {
              commit(nextRound(stateRef.current, data));
              setAdvancing(false);
              const n = stateRef.current.roundIndex + 1;
              api.say("info", `Rodada ${n}!`);
              api.announce(`Rodada ${n} de ${roundCount}.`);
            }, ROUND_TRANSITION_MS);
          }
          break;
        }
        case "mismatch": {
          const en = items.get(event.en)?.en ?? "";
          const pt = items.get(event.pt)?.pt ?? "";
          api.loseLife(event.firstItemId, {
            announce: `Errado: ${en} não é ${pt}. ${livesText(Math.max(0, lives - 1))}.`,
            anchor,
          });
          break;
        }
        default:
          break;
      }
    },
    [advancing, api, commit, data, inactive, items, lives, roundCount],
  );

  const cellItem = (r: number, c: number) => (c === 0 ? left[r] : right[r]);

  const grid = useRovingGrid({
    rows,
    cols: 2,
    isCellDisabled: (r, c) => cellItem(r, c) === undefined,
    onActivate: (r, c) => {
      const id = cellItem(r, c);
      if (id) choose(c === 0 ? "en" : "pt", id);
    },
  });

  function onColumnKey(event: KeyboardEvent<HTMLElement>, side: Side) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && stateRef.current.selected) {
      // Esc com item selecionado desseleciona; o motor só pausa no Esc seguinte.
      event.preventDefault();
      commit(clearSelection(stateRef.current));
      api.say("info", "Toque numa palavra e depois na tradução.");
      return;
    }
    const n = Number(event.key);
    const column = side === "en" ? left : right;
    if (Number.isInteger(n) && n >= 1 && n <= column.length) {
      event.preventDefault();
      const id = column[n - 1];
      if (id) {
        grid.focusCell(n - 1, side === "en" ? 0 : 1);
        choose(side, id);
      }
    }
  }

  function renderColumn(side: Side, ids: readonly string[]) {
    const col = side === "en" ? 0 : 1;
    const label = side === "en" ? "Inglês" : "Português";
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <p aria-hidden="true" className="type-label text-fg-muted uppercase">
          {label}
        </p>
        <ul
          role="listbox"
          aria-label={label}
          className="flex flex-col gap-2"
          onKeyDown={(e) => onColumnKey(e, side)}
        >
          {ids.map((id, r) => {
            const item = items.get(id);
            const text = side === "en" ? item?.en : item?.pt;
            const view = tileView(state, side, id);
            const pair = state.locked[id];
            const cell = grid.getCellProps(r, col);
            return (
              <li key={id} role="presentation" className="flex">
                <GameTile
                  {...cell}
                  ref={(el) => {
                    cell.ref(el);
                    if (el) tileRefs.current.set(`${side}:${id}`, el);
                    else tileRefs.current.delete(`${side}:${id}`);
                  }}
                  role="option"
                  shape="option"
                  state={view}
                  reducedMotion={reducedMotion}
                  aria-selected={view === "selected"}
                  aria-disabled={pair !== undefined || inactive || undefined}
                  aria-label={
                    pair !== undefined ? `${text ?? ""}, par ${pair}, certo` : (text ?? "")
                  }
                  lang={side === "en" ? "en" : undefined}
                  data-item={id}
                  data-side={side}
                  onClick={() => choose(side, id)}
                  corner={
                    pair !== undefined ? (
                      <span aria-hidden="true" className="type-number-sm">
                        {CIRCLED[pair - 1] ?? pair}
                      </span>
                    ) : undefined
                  }
                  className="min-h-touch-target-comfortable w-full type-body break-words"
                >
                  {text}
                </GameTile>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full grid-cols-2 gap-4 md:max-w-app">
      {renderColumn("en", left)}
      {renderColumn("pt", right)}
    </div>
  );
}
