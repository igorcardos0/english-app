"use client";

import { useEffect, useId, useRef, useState, useTransition, type KeyboardEvent } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { InlineAlert } from "@/components/ui/inline-alert";
import { Skeleton, SkeletonBlock } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import {
  searchPeopleAction,
  startDirectMessageAction,
  type PersonSearchHit,
} from "@/lib/chat/actions";
import { PEOPLE_SEARCH_MAX, PEOPLE_SEARCH_MIN } from "@/lib/chat/types";
import { GENERIC_ERROR_MESSAGE } from "@/lib/errors";
import { cn } from "@/lib/utils/cn";

/** Espera depois de digitar (chat.md › Iniciar DM: 300 ms). */
export const SEARCH_DEBOUNCE_MS = 300;

export const NEW_DM_TEXT = Object.freeze({
  title: "Nova mensagem privada",
  search: "Buscar pelo nome",
  tooShort: "Digite pelo menos 2 letras.",
  empty: "Ninguém com esse nome.",
  error: "Não deu para buscar agora.",
  retry: "Tentar de novo",
  tip: "Você também pode abrir o perfil de alguém no ranking e tocar em Enviar mensagem.",
  close: "Fechar",
  ranking: "Ir para o ranking",
});

type SearchState =
  | { kind: "idle" }
  | { kind: "loading"; query: string }
  | { kind: "done"; query: string; people: PersonSearchHit[] }
  | { kind: "error"; query: string };

/** Termo como o servidor vê (espaços juntados e aparados). */
export function normalizeQuery(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function resultsPhrase(count: number): string {
  if (count === 0) return NEW_DM_TEXT.empty;
  return count === 1 ? "1 pessoa encontrada" : `${count} pessoas encontradas`;
}

/**
 * Busca de "Nova mensagem privada" (chat.md › Iniciar DM): Sheet no mobile / Dialog no desktop. Busca no servidor
 * (`searchPeopleAction` → `search_public_profiles`) 300 ms depois de digitar, com 2 a 40 caracteres; tocar numa
 * pessoa abre (ou cria) a DM. ↓ do campo vai para a 1ª pessoa; ↑/↓ entre pessoas; Enter abre. Quem eu bloqueei e
 * quem me bloqueou não aparece (O3-DA-03 L7). Resultado anunciado ("5 pessoas encontradas").
 */
export function NewDirectMessageDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={NEW_DM_TEXT.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {NEW_DM_TEXT.close}
          </Button>
          <ButtonLink href="/ranking" variant="ghost" onClick={onClose}>
            {NEW_DM_TEXT.ranking}
          </ButtonLink>
        </>
      }
    >
      {open ? <PeopleSearch /> : null}
    </Dialog>
  );
}

function PeopleSearch() {
  const [value, setValue] = useState("");
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const [attempt, setAttempt] = useState(0);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLUListElement>(null);
  const inputId = `busca-pessoas-${useId()}`;

  const query = normalizeQuery(value);
  const tooShort = query.length > 0 && query.length < PEOPLE_SEARCH_MIN;
  const searchable = query.length >= PEOPLE_SEARCH_MIN;

  useEffect(() => {
    if (!searchable) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setState({ kind: "loading", query });
      searchPeopleAction({ query })
        .then((result) => {
          if (cancelled) return;
          setState(
            result.ok ? { kind: "done", query, people: result.people } : { kind: "error", query },
          );
        })
        .catch(() => {
          if (!cancelled) setState({ kind: "error", query });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [attempt, query, searchable]);

  // Só vale o resultado do termo atual (resposta atrasada de um termo antigo não aparece).
  const current = searchable && state.kind !== "idle" && state.query === query ? state : null;

  function buttons(): HTMLButtonElement[] {
    return Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowDown") return;
    const first = buttons()[0];
    if (!first) return;
    event.preventDefault();
    first.focus();
  }

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const list = buttons();
    const index = list.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const next = index + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0) document.getElementById(inputId)?.focus();
    else list[Math.min(next, list.length - 1)]?.focus();
  }

  function open(person: PersonSearchHit) {
    if (pending) return;
    setOpenError(null);
    setOpeningId(person.id);
    startTransition(async () => {
      try {
        // Sucesso = `redirect()` para /chat/dm/<id> (a ação não retorna).
        const result = await startDirectMessageAction({ personId: person.id });
        if (result && !result.ok) setOpenError(result.message);
      } catch (thrown) {
        if (thrown && typeof thrown === "object" && "digest" in thrown) throw thrown;
        setOpenError(GENERIC_ERROR_MESSAGE);
      } finally {
        setOpeningId(null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <TextField
        id={inputId}
        type="search"
        label={NEW_DM_TEXT.search}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpenError(null);
        }}
        onKeyDown={onInputKeyDown}
        maxLength={PEOPLE_SEARCH_MAX}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        data-autofocus=""
        help={tooShort ? NEW_DM_TEXT.tooShort : undefined}
      />

      <p role="status" className="sr-only">
        {current?.kind === "done" ? resultsPhrase(current.people.length) : ""}
      </p>

      {current?.kind === "loading" ? (
        <Skeleton label="Buscando…" className="gap-2">
          {[0, 1, 2].map((n) => (
            <span key={n} className="flex items-center gap-3 px-3 py-2">
              <SkeletonBlock className="size-avatar-sm rounded-pill" />
              <SkeletonBlock className="h-5 w-1/2" />
            </span>
          ))}
        </Skeleton>
      ) : null}

      {current?.kind === "error" ? (
        <InlineAlert
          variant="danger"
          action={
            <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              {NEW_DM_TEXT.retry}
            </Button>
          }
        >
          {NEW_DM_TEXT.error}
        </InlineAlert>
      ) : null}

      {current?.kind === "done" && current.people.length === 0 ? (
        <p className="type-body text-fg-muted">{NEW_DM_TEXT.empty}</p>
      ) : null}

      {current?.kind === "done" && current.people.length > 0 ? (
        <ul
          ref={listRef}
          onKeyDown={onListKeyDown}
          aria-label="Pessoas encontradas"
          className="flex flex-col gap-1"
        >
          {current.people.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => open(person)}
                aria-busy={openingId === person.id || undefined}
                disabled={pending && openingId !== person.id}
                className={cn(
                  "flex min-h-touch-target-comfortable w-full items-center gap-3 rounded-md px-3 py-2 text-left text-fg",
                  "transition-colors duration-(--bt-duration-fast) hover:bg-surface-raised disabled:opacity-60",
                )}
              >
                <Avatar avatarKey={person.avatarKey} size="sm" />
                <span className="min-w-0 flex-1 truncate type-body font-bold">
                  {person.displayName}
                </span>
                <Icon
                  name={openingId === person.id ? "refresh" : "chevron-right"}
                  className={cn(
                    "text-fg-muted",
                    openingId === person.id && "motion-safe:animate-spin",
                  )}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {openError ? (
        <p role="alert" className="flex items-start gap-1 type-body-sm text-fg-danger">
          <Icon name="warning" />
          <span>{openError}</span>
        </p>
      ) : null}

      <p className="type-caption text-fg-muted">{NEW_DM_TEXT.tip}</p>
    </div>
  );
}
