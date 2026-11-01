"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Icon } from "@/components/ui/icon";
import { INPUT_CLASSES } from "@/components/ui/text-field";
import { cn } from "@/lib/utils/cn";

import { SelectField, type SelectOption } from "./select-field";

const SEARCH_DELAY_MS = 300;

/** Troca parâmetros da URL atual (sempre volta para a página 1 e descarta o cursor). */
function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    next.delete("pagina");
    next.delete("depois");
    const query = next.toString();
    startTransition(() =>
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }
  return { update, pending, searchParams };
}

/**
 * Busca da AdminToolbar (README): campo `search` com espera de 300 ms, termo na URL (`?q=`), busca no servidor.
 * Atalho "/" foca a busca (só fora de campos de texto).
 */
export function AdminSearch({
  label,
  param = "q",
  maxLength = 100,
}: {
  label: string;
  param?: string;
  maxLength?: number;
}) {
  const { update, pending, searchParams } = useUpdateParams();
  const initial = searchParams.get(param) ?? "";
  const [value, setValue] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSent = useRef(initial);

  useEffect(() => {
    const term = value.trim();
    if (term === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = term;
      update({ [param]: term || null });
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [value, param, update]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "/" || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
        return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <label htmlFor={`busca-${param}`} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-muted">
          <Icon name="search" />
        </span>
        <input
          ref={inputRef}
          id={`busca-${param}`}
          type="search"
          value={value}
          maxLength={maxLength}
          placeholder={label}
          autoComplete="off"
          aria-busy={pending || undefined}
          onChange={(event) => setValue(event.target.value)}
          className={cn(INPUT_CLASSES, "pl-11")}
        />
      </div>
    </div>
  );
}

/** Filtro da AdminToolbar como `<select>` nativo que grava na URL. */
export function AdminFilterSelect({
  label,
  param,
  options,
  allLabel,
}: {
  label: string;
  param: string;
  options: readonly SelectOption[];
  allLabel: string;
}) {
  const { update, searchParams } = useUpdateParams();
  return (
    <SelectField
      label={label}
      options={[{ value: "", label: allLabel }, ...options]}
      value={searchParams.get(param) ?? ""}
      onChange={(event) => update({ [param]: event.target.value || null })}
      className="sm:w-48"
    />
  );
}

/** "Limpar filtros": remove os parâmetros dados (mantém os demais). */
export function ClearFiltersButton({
  params,
  label = "Limpar filtros",
}: {
  params: readonly string[];
  label?: string;
}) {
  const { update } = useUpdateParams();
  return (
    <button
      type="button"
      className="min-h-touch-target rounded-md px-3 type-label text-fg-brand underline"
      onClick={() => update(Object.fromEntries(params.map((p) => [p, null])))}
    >
      {label}
    </button>
  );
}
