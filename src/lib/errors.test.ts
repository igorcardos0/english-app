import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DB_ERROR_MESSAGES,
  GENERIC_ERROR_MESSAGE,
  chatSuspendedMessage,
  dbErrorCode,
  gameSessionResultMessage,
  joinClassResultMessage,
  translateDbError,
} from "./errors";

/** Códigos da seção 2 do catálogo (fonte da verdade do lead-dados). */
function codesFromCatalog(): string[] {
  const markdown = readFileSync(resolve(process.cwd(), "docs/dados/erros.md"), "utf8");
  const start = markdown.indexOf("## 2. Códigos de erro");
  const end = markdown.indexOf("## 3. Estados");
  const section = markdown.slice(start, end);
  const codes = [...section.matchAll(/^\| `([A-Z][A-Z0-9_]+)` \|/gm)].map(
    (match) => match[1] ?? "",
  );
  return [...new Set(codes)];
}

describe("translateDbError", () => {
  const catalog = codesFromCatalog();

  it("reads a non-trivial list of codes from docs/dados/erros.md §2", () => {
    expect(catalog.length).toBeGreaterThanOrEqual(35);
  });

  it("has no stale codes that left the catalog", () => {
    expect(Object.keys(DB_ERROR_MESSAGES).sort()).toEqual([...catalog].sort());
  });

  it.each(catalog)("has a PT-BR message for %s", (code) => {
    expect(DB_ERROR_MESSAGES[code]).toEqual(expect.any(String));
    expect(translateDbError({ code: "P0001", message: code })).toBe(DB_ERROR_MESSAGES[code]);
  });

  it("maps native Postgres/PostgREST errors to generic messages", () => {
    expect(
      translateDbError({
        code: "42501",
        message: "new row violates row-level security policy for table profiles",
      }),
    ).toBe("Você não tem permissão para isso.");
    expect(
      translateDbError({
        code: "23505",
        message: "duplicate key value violates unique constraint",
      }),
    ).toBe("Isso já foi feito.");
    expect(
      translateDbError({
        code: "23514",
        message: 'violates check constraint "profiles_avatar_key_format"',
      }),
    ).toBe("Confira os dados e tente de novo.");
    expect(translateDbError({ code: "PGRST301", message: "JWT expired" })).toBe(
      "Sua sessão expirou. Entre de novo para continuar.",
    );
    expect(
      translateDbError({ code: "PGRST202", message: "Could not find the function public.x" }),
    ).toBe(GENERIC_ERROR_MESSAGE);
  });

  it("never echoes the raw message (SR-FE-27)", () => {
    const raw = 'relation "private.secret_table" does not exist';
    expect(translateDbError({ code: "P0001", message: raw })).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateDbError({ code: "XX000", message: raw })).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateDbError({ code: "P0001", message: "toString" })).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateDbError({ message: raw })).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateDbError(null)).toBe(GENERIC_ERROR_MESSAGE);
    expect(translateDbError(undefined)).toBe(GENERIC_ERROR_MESSAGE);
  });

  it("returns the stable code only for known P0001 errors", () => {
    expect(dbErrorCode({ code: "P0001", message: "DISPLAY_NAME_RESERVED" })).toBe(
      "DISPLAY_NAME_RESERVED",
    );
    expect(dbErrorCode({ code: "P0001", message: "whatever" })).toBeNull();
    expect(dbErrorCode({ code: "42501", message: "FORBIDDEN" })).toBeNull();
  });
});

describe("jsonb state helpers (erros.md §3)", () => {
  it("translates complete_game_session results", () => {
    expect(gameSessionResultMessage({ status: "completed" })).toBeNull();
    expect(gameSessionResultMessage({ status: "failed" })).toBe(
      "Acabaram as vidas! Tente de novo.",
    );
    expect(gameSessionResultMessage({ status: "rejected", reason: "TOO_FAST" })).toBe(
      "Rápido demais! Jogue com calma para ganhar XP.",
    );
    expect(gameSessionResultMessage({ status: "rejected", reason: "SESSION_EXPIRED" })).toBe(
      "A partida expirou. Comece de novo.",
    );
    expect(gameSessionResultMessage({ status: "rejected", reason: "???" })).toBe(
      "Não conseguimos validar esta partida.",
    );
  });

  it("translates join_class_by_code results with interpolation", () => {
    expect(joinClassResultMessage({ status: "joined", class: { name: "Turma Foguete" } })).toBe(
      "Bem-vindo à Turma Foguete!",
    );
    expect(joinClassResultMessage({ status: "invalid_code" })).toBe(
      "Código inválido. Confira com seu professor ou admin.",
    );
    expect(
      joinClassResultMessage({
        status: "already_member",
        same_class: true,
        class: { name: "Turma Raio" },
      }),
    ).toBe("Você já está nesta turma.");
    expect(
      joinClassResultMessage({
        status: "already_member",
        same_class: false,
        class: { name: "Turma Raio" },
      }),
    ).toBe("Você já está na Turma Raio. Saia dela para entrar em outra.");
    expect(joinClassResultMessage({ status: "rate_limited", retry_after_seconds: 125 })).toBe(
      "Muitas tentativas. Tente de novo em 3 min.",
    );
    expect(joinClassResultMessage({ status: "nope" })).toBe(GENERIC_ERROR_MESSAGE);
  });

  it("formats the chat suspension date in Brasília time", () => {
    expect(chatSuspendedMessage("2026-11-12T21:30:00Z")).toBe(
      "Seu chat está suspenso até 12/11, 18:30.",
    );
    expect(chatSuspendedMessage("not a date")).toBe("Seu chat está suspenso no momento.");
  });
});
