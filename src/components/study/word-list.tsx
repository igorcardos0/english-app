"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmojiImage } from "@/components/ui/emoji-image";
import type { GameWord } from "@/games/engine/types";
import { cn } from "@/lib/utils/cn";

const POS_PT: Readonly<Record<string, string>> = {
  noun: "substantivo",
  verb: "verbo",
  adjective: "adjetivo",
  adverb: "advérbio",
  pronoun: "pronome",
  preposition: "preposição",
  conjunction: "conjunção",
  interjection: "interjeição",
  determiner: "determinante",
  numeral: "numeral",
  phrase: "expressão",
};

export function partOfSpeechPt(pos: string): string {
  return POS_PT[pos] ?? "";
}

const VISIBLE = 5;

/**
 * Palavras da etapa (estudar.md › Etapa): emoji Twemoji (alt = PT), EN `lang="en"`, PT e classe gramatical.
 * Mostra 5 com "Ver todas" / "Mostrar menos"; ≥ lg todas visíveis.
 */
export function WordList({
  words,
}: {
  words: readonly Pick<GameWord, "id" | "en" | "pt" | "emoji" | "partOfSpeech">[];
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <ul id={id} className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {words.map((w, i) => (
          <li
            key={w.id}
            className={cn(
              "flex min-h-touch-target-comfortable items-center gap-3 border-b-hairline border-default py-2",
              !expanded && i >= VISIBLE && "hidden lg:flex",
            )}
          >
            <EmojiImage code={w.emoji} label={w.pt} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span>
                <span lang="en" className="type-title text-fg">
                  {w.en}
                </span>{" "}
                <span className="type-body text-fg-muted">— {w.pt}</span>
              </span>
              {partOfSpeechPt(w.partOfSpeech) ? (
                <span className="type-caption text-fg-muted">{partOfSpeechPt(w.partOfSpeech)}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {words.length > VISIBLE ? (
        <Button
          variant="ghost"
          className="self-start lg:hidden"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Mostrar menos" : "Ver todas"}
        </Button>
      ) : null}
    </div>
  );
}
