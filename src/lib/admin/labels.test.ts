import { describe, expect, it } from "vitest";

import {
  AUDIT_ACTION_OPTIONS,
  auditActionLabel,
  auditTargetTypeLabel,
  contentReportReasonLabel,
  personStatus,
  reportDetailsText,
  reportReasonLabel,
} from "./labels";

/** Todas as `action` gravadas (contrato §5), inclusive `<tabela>.<op>` de conteúdo e `profanity_terms`. */
const CONTRACT_ACTIONS = [
  "class.create",
  "class.update",
  "class.regenerate_code",
  "user.move_class",
  "user.set_role",
  "user.suspend",
  "user.lift_suspension",
  "user.ban",
  "user.unban",
  "user.delete",
  "account_deleted",
  "message.delete",
  "message.restore",
  "report.resolve",
  "content_report.resolve",
  "settings.update",
  "levels.update",
  "stages.update",
  "words.update",
  "words.insert",
  "words.delete",
  "stage_words.insert",
  "sentences.update",
  "profanity_terms.insert",
  "profanity_terms.delete",
];

describe("auditActionLabel", () => {
  it.each(CONTRACT_ACTIONS)("has a PT label for %s", (action) => {
    const label = auditActionLabel(action, {});
    expect(label).not.toBe(action);
    expect(label).toMatch(/^[A-ZÀ-Ú]/);
  });

  it("uses the E2E names (contrato §7)", () => {
    expect(auditActionLabel("class.create", {})).toBe("Criou turma");
    expect(auditActionLabel("user.move_class", { from: null, to: "c1" })).toBe("Moveu de turma");
  });

  it("refines the verb from details", () => {
    expect(auditActionLabel("user.move_class", { from: "c1", to: null })).toBe("Removeu da turma");
    expect(auditActionLabel("report.resolve", { to: "dismissed" })).toBe("Descartou denúncia");
    expect(auditActionLabel("report.resolve", { to: "open" })).toBe("Reabriu denúncia");
    expect(auditActionLabel("content_report.resolve", { to: "resolved" })).toBe("Resolveu report");
    expect(auditActionLabel("words.update", { changes: { published: [true, false] } })).toBe(
      "Despublicou palavra",
    );
    expect(auditActionLabel("stages.update", { changes: { published: [false, true] } })).toBe(
      "Publicou etapa",
    );
    expect(auditActionLabel("words.update", { changes: { pt: ["cosinha", "cozinha"] } })).toBe(
      "Editou palavra",
    );
    expect(
      auditActionLabel("user.suspend", { until: "2026-11-04T12:00:00Z" }, "2026-11-01T12:00:00Z"),
    ).toBe("Suspendeu chat (3 d)");
  });

  it("falls back to the raw action for unknown values", () => {
    expect(auditActionLabel("x.unknown", {})).toBe("x.unknown");
  });

  it("lists every content table op as a filter option", () => {
    const values = AUDIT_ACTION_OPTIONS.map((o) => o.value);
    expect(values).toContain("words.update");
    expect(values).toContain("profanity_terms.delete");
    expect(new Set(values).size).toBe(values.length);
  });
});

describe("target and status labels", () => {
  it("names target types", () => {
    expect(auditTargetTypeLabel("user")).toBe("Pessoa");
    expect(auditTargetTypeLabel("class")).toBe("Turma");
    expect(auditTargetTypeLabel("words")).toBe("Palavra");
    expect(auditTargetTypeLabel("settings")).toBe("Configurações");
  });
  it("derives the person status", () => {
    expect(personStatus({ banned: true, suspended_until: null })).toBe("banned");
    expect(
      personStatus({ banned: false, suspended_until: new Date(Date.now() + 1e6).toISOString() }),
    ).toBe("suspended");
    expect(
      personStatus({ banned: false, suspended_until: new Date(Date.now() - 1e6).toISOString() }),
    ).toBe("active");
  });
  it("maps report reasons (contrato §5)", () => {
    expect(reportReasonLabel("harassment")).toBe("Ofensa ou assédio");
    expect(reportReasonLabel("other", "[dados pessoais] telefone")).toBe("Dados pessoais expostos");
    expect(reportDetailsText("[dados pessoais] telefone")).toBe("telefone");
    expect(contentReportReasonLabel("other", "Pista confusa: x")).toBe("Pista confusa");
    expect(contentReportReasonLabel("wrong_translation")).toBe("Tradução errada");
  });
});
