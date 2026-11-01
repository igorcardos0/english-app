import { describe, expect, it } from "vitest";

import { CHAT_REPORT_REASONS, toDbChatReport } from "./report-reasons";

describe("motivos de denúncia → enum report_reason (contrato §5)", () => {
  it("lista da UX na ordem", () => {
    expect(CHAT_REPORT_REASONS.map((r) => r.label)).toEqual([
      "Ofensa ou assédio",
      "Spam ou propaganda",
      "Golpe ou link suspeito",
      "Conteúdo sexual ou violento",
      "Dados pessoais expostos",
      "Outro",
    ]);
  });

  it("mapeia para o banco; dados pessoais = other com prefixo", () => {
    expect(toDbChatReport("offense", "")).toEqual({ reason: "harassment", details: null });
    expect(toDbChatReport("sexual_violent", " x ")).toEqual({ reason: "sexual", details: "x" });
    expect(toDbChatReport("scam", "")).toEqual({ reason: "scam", details: null });
    expect(toDbChatReport("personal_data", "")).toEqual({
      reason: "other",
      details: "[dados pessoais]",
    });
    expect(toDbChatReport("personal_data", "meu CPF")).toEqual({
      reason: "other",
      details: "[dados pessoais] meu CPF",
    });
  });
});
