import { describe, expect, it } from "vitest";

import {
  RATE_MINUTE_WAIT_MS,
  SEND_ERROR_TEXT,
  classifySendError,
  counterText,
  counterThreshold,
  retryLabel,
  secondsUntil,
} from "./send-errors";

const p = (message: string) => ({ code: "P0001", message });

describe("classifySendError (trigger messages_before_insert)", () => {
  it("palavrão: alerta com a microcopy do contrato §7", () => {
    expect(classifySendError(p("CHAT_PROFANITY"), 0)).toEqual({
      kind: "alert",
      message: "Sua mensagem tem uma palavra que não é permitida aqui. Edite e tente de novo.",
    });
  });

  it("limites, tamanho, contato e vazio", () => {
    expect(classifySendError(p("CHAT_RATE_MINUTE"), 1000)).toEqual({
      kind: "rate-minute",
      message: SEND_ERROR_TEXT.rateMinute,
      retryAt: 1000 + RATE_MINUTE_WAIT_MS,
    });
    expect(classifySendError(p("CHAT_RATE_DAY"), 0).kind).toBe("rate-day");
    expect(classifySendError(p("CHAT_TOO_LONG"), 0)).toEqual({
      kind: "alert",
      message: SEND_ERROR_TEXT.tooLong,
    });
    expect(classifySendError(p("CHAT_CONTACT_BLOCKED"), 0)).toMatchObject({ kind: "alert" });
    expect(classifySendError(p("CHAT_EMPTY"), 0)).toMatchObject({ kind: "alert" });
  });

  it("moderação e permissões", () => {
    expect(classifySendError(p("CHAT_SUSPENDED"), 0)).toEqual({ kind: "suspended" });
    expect(classifySendError(p("DM_UNAVAILABLE"), 0)).toEqual({
      kind: "dm-unavailable",
      message: "Não é possível enviar mensagens para esta pessoa.",
    });
    expect(classifySendError(p("CHAT_ROOM_FORBIDDEN"), 0).kind).toBe("forbidden");
    expect(classifySendError({ code: "42501", message: "rls" }, 0).kind).toBe("forbidden");
    expect(classifySendError(p("ACCOUNT_BANNED"), 0)).toEqual({ kind: "banned" });
    expect(classifySendError(p("AUTH_REQUIRED"), 0)).toEqual({ kind: "auth" });
  });

  it("rede vira bolha 'Não enviada'; desconhecido vira genérico (nunca a mensagem crua)", () => {
    expect(classifySendError({ code: "", message: "TypeError: Failed to fetch" }, 0)).toEqual({
      kind: "network",
    });
    expect(classifySendError(null, 0)).toEqual({ kind: "network" });
    expect(classifySendError(p("WHATEVER"), 0)).toEqual({
      kind: "alert",
      message: SEND_ERROR_TEXT.generic,
    });
    expect(classifySendError({ code: "XX000", message: "relation messages" }, 0)).toEqual({
      kind: "alert",
      message: SEND_ERROR_TEXT.generic,
    });
  });
});

describe("contagem regressiva do limite por minuto", () => {
  it("arredonda para cima e nunca fica negativa", () => {
    expect(secondsUntil(60_000, 17_500)).toBe(43);
    expect(secondsUntil(60_000, 59_001)).toBe(1);
    expect(secondsUntil(60_000, 61_000)).toBe(0);
    expect(retryLabel(42)).toBe("Enviar em 42 s");
  });
});

describe("contador do composer", () => {
  it("texto e faixas de anúncio", () => {
    expect(counterText(432, 500)).toBe("432/500");
    expect(counterText(503, 500)).toBe("503/500 · Passou 3 caracteres");
    expect(counterText(501, 500)).toBe("501/500 · Passou 1 caractere");
    expect(counterThreshold(450, 500)).toBe(0);
    expect(counterThreshold(451, 500)).toBe(1);
    expect(counterThreshold(501, 500)).toBe(2);
  });
});
