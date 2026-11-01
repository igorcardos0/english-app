"use client";

import Image from "next/image";
import { useRef, type KeyboardEvent } from "react";

import { AVATARS } from "@/lib/avatars";
import { cn } from "@/lib/utils/cn";

import { Icon } from "./icon";

type AvatarPickerProps = {
  value: string;
  onValueChange: (key: string) => void;
  /** Rótulo do grupo (padrão "Escolha seu avatar"). */
  label?: string;
  /** Envia o valor num formulário nativo, se preciso. */
  name?: string;
  disabled?: boolean;
  className?: string;
};

function columnCount(grid: HTMLElement): number {
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length;
  return columns > 0 ? columns : 4;
}

/**
 * Seletor dos 12 avatares (componentes.md › AvatarPicker): `radiogroup` com foco itinerante;
 * ←/→ andam um, ↑/↓ andam uma linha, Home/End vão às pontas, e a seta já seleciona (como rádio).
 * Grade de 4 colunas (6 a partir de `sm`) com Avatar `size.avatar-md` (cabe em 320 px).
 */
export function AvatarPicker({
  value,
  onValueChange,
  label = "Escolha seu avatar",
  name,
  disabled = false,
  className,
}: AvatarPickerProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const selectedIndex = Math.max(
    0,
    AVATARS.findIndex((avatar) => avatar.key === value),
  );

  function select(index: number) {
    const avatar = AVATARS[index];
    if (!avatar) return;
    onValueChange(avatar.key);
    gridRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled || !gridRef.current) return;
    const last = AVATARS.length - 1;
    const columns = columnCount(gridRef.current);
    const moves: Record<string, number> = {
      ArrowRight: selectedIndex + 1,
      ArrowLeft: selectedIndex - 1,
      ArrowDown: selectedIndex + columns,
      ArrowUp: selectedIndex - columns,
      Home: 0,
      End: last,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(Math.min(last, Math.max(0, target)));
  }

  return (
    <div className={className}>
      <div
        ref={gridRef}
        role="radiogroup"
        aria-label={label}
        aria-disabled={disabled || undefined}
        onKeyDown={onKeyDown}
        className="grid grid-cols-4 justify-items-center gap-2 sm:grid-cols-6"
      >
        {AVATARS.map((avatar, index) => {
          const checked = index === selectedIndex;
          return (
            <button
              key={avatar.key}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={avatar.alt}
              tabIndex={checked ? 0 : -1}
              disabled={disabled}
              onClick={() => select(index)}
              className={cn(
                "relative inline-flex cursor-pointer rounded-md border-pixel p-1 transition-colors duration-(--bt-duration-fast)",
                checked
                  ? "border-line-brand bg-brand-subtle"
                  : "border-transparent hover:bg-surface-raised",
                "disabled:cursor-not-allowed disabled:opacity-60",
              )}
            >
              <Image
                src={avatar.src}
                width={64}
                height={64}
                alt=""
                unoptimized
                className="pixelated block size-avatar-md"
              />
              {checked ? (
                <span className="absolute -top-1 -right-1 inline-flex rounded-pill bg-brand p-0.5 text-fg-on-brand">
                  <Icon name="check" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {name ? <input type="hidden" name={name} value={AVATARS[selectedIndex]?.key ?? ""} /> : null}
    </div>
  );
}
