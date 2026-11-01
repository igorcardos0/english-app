"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmojiImage, isEmojiCode } from "@/components/ui/emoji-image";
import { InlineAlert } from "@/components/ui/inline-alert";
import { TextField } from "@/components/ui/text-field";
import { updateWordAction } from "@/lib/admin/content-actions";
import { PART_OF_SPEECH_LABELS } from "@/lib/admin/labels";

import { SelectField } from "./select-field";
import { TextAreaField } from "./text-area-field";
import { useAdminAction } from "./use-admin-action";
import { useUnsavedGuard } from "./use-unsaved-guard";

export type WordForm = {
  en: string;
  pt: string;
  partOfSpeech: string;
  emoji: string;
  exampleEn: string;
  examplePt: string;
  distractorsEn: [string, string, string];
  distractorsPt: [string, string, string];
  crosswordClue: string;
};

/** Validação do cliente (mesmas regras do schema do servidor; o servidor reconfere tudo). */
export function wordFormErrors(form: WordForm): Partial<Record<keyof WordForm, string>> {
  const errors: Partial<Record<keyof WordForm, string>> = {};
  if (!form.en.trim()) errors.en = "Preencha o inglês.";
  else if (form.en.trim().length > 40) errors.en = "Use no máximo 40 caracteres.";
  if (!form.pt.trim()) errors.pt = "Preencha o português.";
  else if (form.pt.trim().length > 60) errors.pt = "Use no máximo 60 caracteres.";
  const emoji = form.emoji.trim().toLowerCase();
  if (emoji && !isEmojiCode(emoji)) errors.emoji = "Código de emoji não encontrado.";
  for (const key of ["exampleEn", "examplePt"] as const) {
    const length = form[key].trim().length;
    if (length === 0 || length > 160) errors[key] = "Preencha a frase (até 160 caracteres).";
  }
  for (const [key, answer] of [
    ["distractorsEn", form.en],
    ["distractorsPt", form.pt],
  ] as const) {
    const values = [answer, ...form[key]].map((v) => v.trim().toLocaleLowerCase("pt-BR"));
    if (values.some((v) => v === "") || new Set(values).size !== values.length) {
      errors[key] = "Os distratores precisam ser diferentes da palavra e entre si.";
    }
  }
  const clue = form.crosswordClue.trim().length;
  if (clue < 3 || clue > 60) errors.crosswordClue = "A pista tem de 3 a 60 caracteres.";
  return errors;
}

/** Editor de palavra (conteudo.md): campos de `words`, validação, "Descartar alterações?" ao sair. */
export function WordEditor({ wordId, initial }: { wordId: string; initial: WordForm }) {
  const router = useRouter();
  const { run, pending, toast } = useAdminAction();
  const [form, setForm] = useState<WordForm>(initial);
  const [saved, setSaved] = useState<WordForm>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<{ field?: string; message: string } | null>(null);
  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);
  const guard = useUnsavedGuard(dirty, "a palavra");
  const errors = submitted ? wordFormErrors(form) : {};
  const fieldError = (key: keyof WordForm) =>
    errors[key] ?? (serverError?.field === key ? serverError.message : null);

  function set<K extends keyof WordForm>(key: K, value: WordForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setServerError(null);
  }

  async function save() {
    setSubmitted(true);
    if (Object.keys(wordFormErrors(form)).length > 0) return;
    const result = await run(
      () =>
        updateWordAction({
          wordId,
          ...form,
          emoji: form.emoji.trim(),
        }),
      { silentError: true },
    );
    if (!result.ok) {
      const field = result.field?.split(".")[0];
      setServerError({ field, message: result.message });
      return;
    }
    setSaved(form);
    setSubmitted(false);
    toast.show("Palavra salva.");
    router.refresh();
  }

  const emoji = form.emoji.trim().toLowerCase();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      noValidate
    >
      {serverError && !serverError.field ? (
        <InlineAlert variant="danger" role="alert">
          Não deu para salvar. {serverError.message}
        </InlineAlert>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Inglês"
          lang="en"
          value={form.en}
          maxLength={40}
          onChange={(e) => set("en", e.target.value)}
          error={fieldError("en")}
        />
        <TextField
          label="Português"
          value={form.pt}
          maxLength={60}
          onChange={(e) => set("pt", e.target.value)}
          error={fieldError("pt")}
        />
        <SelectField
          label="Classe gramatical"
          options={Object.entries(PART_OF_SPEECH_LABELS).map(([value, label]) => ({
            value,
            label,
          }))}
          value={form.partOfSpeech}
          onChange={(e) => set("partOfSpeech", e.target.value)}
        />
        <div className="flex items-end gap-3">
          <TextField
            label="Emoji (código Twemoji)"
            value={form.emoji}
            maxLength={40}
            spellCheck={false}
            autoComplete="off"
            help="Ex.: 1f373. Deixe vazio para sem emoji."
            onChange={(e) => set("emoji", e.target.value)}
            error={fieldError("emoji")}
            className="min-w-0 flex-1"
          />
          <span className="mb-8 flex size-icon-xl shrink-0 items-center justify-center rounded-md bg-surface-sunken">
            {isEmojiCode(emoji) ? (
              <EmojiImage code={emoji} label={`Prévia do emoji de ${form.en}`} size="md" />
            ) : null}
          </span>
        </div>
      </div>
      <TextAreaField
        label="Frase em inglês"
        lang="en"
        rows={2}
        maxLength={160}
        value={form.exampleEn}
        onChange={(e) => set("exampleEn", e.target.value)}
        error={fieldError("exampleEn")}
        help="Precisa conter a palavra em inglês exatamente uma vez."
      />
      <TextAreaField
        label="Frase em português"
        rows={2}
        maxLength={160}
        value={form.examplePt}
        onChange={(e) => set("examplePt", e.target.value)}
        error={fieldError("examplePt")}
      />
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 type-label text-fg">Distratores (inglês)</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {form.distractorsEn.map((value, index) => (
            <TextField
              key={index}
              label={`Distrator ${index + 1} em inglês`}
              lang="en"
              value={value}
              maxLength={60}
              onChange={(e) => {
                const next = [...form.distractorsEn] as WordForm["distractorsEn"];
                next[index] = e.target.value;
                set("distractorsEn", next);
              }}
            />
          ))}
        </div>
        {fieldError("distractorsEn") ? (
          <p className="type-body-sm text-fg-danger">{fieldError("distractorsEn")}</p>
        ) : null}
      </fieldset>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 type-label text-fg">Distratores (português)</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {form.distractorsPt.map((value, index) => (
            <TextField
              key={index}
              label={`Distrator ${index + 1} em português`}
              value={value}
              maxLength={60}
              onChange={(e) => {
                const next = [...form.distractorsPt] as WordForm["distractorsPt"];
                next[index] = e.target.value;
                set("distractorsPt", next);
              }}
            />
          ))}
        </div>
        {fieldError("distractorsPt") ? (
          <p className="type-body-sm text-fg-danger">{fieldError("distractorsPt")}</p>
        ) : null}
      </fieldset>
      <TextField
        label="Pista das cruzadas"
        lang="en"
        value={form.crosswordClue}
        maxLength={60}
        showCounter
        onChange={(e) => set("crosswordClue", e.target.value)}
        error={fieldError("crosswordClue")}
      />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          disabled={!dirty || pending}
          onClick={() => {
            setForm(saved);
            setSubmitted(false);
            setServerError(null);
          }}
        >
          Desfazer alterações
        </Button>
        <Button type="submit" loading={pending} disabled={!dirty}>
          Salvar palavra
        </Button>
      </div>
      {guard}
    </form>
  );
}
