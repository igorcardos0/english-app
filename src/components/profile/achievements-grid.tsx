"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { BrandImage } from "@/components/ui/brand-image";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { achievementArt } from "@/lib/achievements";
import { formatUnlockedDate, type AchievementView } from "@/lib/progress/achievements-view";
import { cn } from "@/lib/utils/cn";

export const SEEN_STORAGE_KEY = "bt-achievements-seen";
const WIDE_QUERY = "(min-width: 40rem)"; // breakpoint `sm` do Tailwind: grade de 5 colunas

function readSeen(): Set<string> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SEEN_STORAGE_KEY) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : []);
  } catch {
    return new Set();
  }
}

function writeSeen(codes: readonly string[]): void {
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(codes));
  } catch {
    // Sem armazenamento: a marca "Nova" volta a aparecer na próxima visita.
  }
}

/** "Nova" = desbloqueada e ainda não vista neste aparelho. Calculado uma vez por montagem (o banco não tem `seen`). */
let newSnapshot: { key: string; codes: ReadonlySet<string> } | null = null;
function newCodesFor(unlocked: readonly string[]): ReadonlySet<string> {
  const key = unlocked.join(",");
  if (newSnapshot?.key !== key) {
    const seen = readSeen();
    newSnapshot = { key, codes: new Set(unlocked.filter((c) => !seen.has(c))) };
  }
  return newSnapshot.codes;
}

const EMPTY: ReadonlySet<string> = new Set();
const noopSubscribe = () => () => {};

function subscribeWide(onChange: () => void) {
  const media = window.matchMedia?.(WIDE_QUERY);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}
const isWide = () => window.matchMedia?.(WIDE_QUERY).matches ?? false;

/**
 * Grade das 10 conquistas (perfil-configuracoes.md › Tela: Conquistas): lista de botões com roving tabindex
 * (setas; ↑/↓ pulam uma linha da grade de 3 ou 5 colunas), Enter/Espaço abre o detalhe. Estado nunca só pela arte.
 */

export function AchievementsGrid({ views }: { views: readonly AchievementView[] }) {
  const unlockedCodes = views.filter((v) => v.unlocked).map((v) => v.code);
  const isNew = useSyncExternalStore(
    noopSubscribe,
    () => newCodesFor(unlockedCodes),
    () => EMPTY,
  );
  const cols = useSyncExternalStore(
    subscribeWide,
    () => (isWide() ? 5 : 3),
    () => 3,
  );
  const [active, setActive] = useState(0);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // Ao abrir a tela, as "Nova" passam a vistas (a marca continua até a próxima visita).
  const seenKey = unlockedCodes.join(",");
  useEffect(() => {
    if (seenKey === "") return;
    // Fixa o "Nova" desta visita ANTES de gravar (na hidratação o snapshot do cliente é lido depois dos efeitos).
    newCodesFor(seenKey.split(","));
    writeSeen([...new Set([...readSeen(), ...seenKey.split(",")])]);
    return () => {
      // Próxima visita relê o aparelho (as de agora já estão vistas). Adiado: a remontagem do StrictMode (dev)
      // acontece antes do timer e mantém o "Nova" desta visita.
      const key = seenKey;
      window.setTimeout(() => {
        if (newSnapshot?.key === key) newSnapshot = null;
      }, 0);
    };
  }, [seenKey]);

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = views.length - 1;
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: cols,
      ArrowUp: -cols,
    };
    let next: number | null = null;
    if (event.key in delta) next = index + (delta[event.key] ?? 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === null || next < 0 || next > last) {
      if (next !== null) event.preventDefault();
      return;
    }
    event.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };

  const open = views.find((v) => v.code === openCode) ?? null;

  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5" aria-label="Conquistas">
        {views.map((view, index) => {
          const fresh = view.unlocked && isNew.has(view.code);
          return (
            <li key={view.code}>
              <button
                type="button"
                ref={(el) => {
                  refs.current[index] = el;
                }}
                tabIndex={index === active ? 0 : -1}
                aria-describedby={`conquista-${view.code}-detalhe`}
                aria-haspopup="dialog"
                onFocus={() => setActive(index)}
                onKeyDown={(event) => move(event, index)}
                onClick={() => setOpenCode(view.code)}
                className={cn(
                  "flex w-full min-w-touch-target flex-col items-center gap-1 rounded-md p-2 text-center",
                  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised",
                )}
              >
                <span className="relative inline-flex">
                  <BrandImage
                    src={achievementArt(view.code, view.unlocked)}
                    width={64}
                    height={64}
                  />
                  {view.unlocked ? null : (
                    <span className="absolute right-0 bottom-0 inline-flex rounded-sm bg-surface text-fg-muted">
                      <Icon name="lock" />
                    </span>
                  )}
                </span>
                {/* Nome acessível = o texto visível (sem aria-label: WCAG 2.5.3 Label in Name: título + estado + "Nova");
                    o complemento (critério) vai na descrição acessível, fora do botão. */}
                <span
                  className={cn(
                    "line-clamp-2 type-caption",
                    view.unlocked ? "text-fg" : "text-fg-muted",
                  )}
                >
                  {view.title}
                </span>
                <span className="type-caption text-fg-muted">
                  {view.unlocked ? formatUnlockedDate(view.unlockedAt) : "Bloqueada"}
                </span>
                {fresh ? (
                  <Badge variant="new" className="mt-0.5">
                    Nova
                  </Badge>
                ) : null}
              </button>
              <span id={`conquista-${view.code}-detalhe`} className="sr-only">
                {view.unlocked ? "Desbloqueada." : view.criterion}
              </span>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={open !== null}
        onClose={() => setOpenCode(null)}
        hideCloseButton
        title={open?.title ?? ""}
        footer={
          <Button variant="secondary" onClick={() => setOpenCode(null)} data-autofocus="">
            Fechar
          </Button>
        }
      >
        {open ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <BrandImage src={achievementArt(open.code, open.unlocked)} width={128} height={128} />
            <p className="type-body text-fg">{open.criterion}</p>
            {open.unlocked ? (
              <p className="flex items-center gap-1 type-body-sm text-fg-success">
                <Icon name="check" />
                Desbloqueada em {formatUnlockedDate(open.unlockedAt)}
              </p>
            ) : (
              <p className="flex items-center gap-1 type-body-sm text-fg-muted">
                <Icon name="lock" />
                Bloqueada
              </p>
            )}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
