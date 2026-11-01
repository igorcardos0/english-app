import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath (SR-FE-09)", () => {
  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    "/%2F%2Fevil.example",
    "javascript:alert(1)",
    "/%5Cevil.example",
    "/%252F%252Fevil.example",
    "\\\\evil.example",
    "/inicio@evil.example",
    "/inicio\n/x",
    "/%0d%0aSet-Cookie:x",
    "/%E0%A4%A",
    "evil.example",
    "",
  ])("rejects %j", (value) => {
    expect(safeRedirectPath(value)).toBe("/inicio");
  });

  it.each([undefined, null, 42, {}, ["/estudar"]])("rejects non-string %j", (value) => {
    expect(safeRedirectPath(value)).toBe("/inicio");
  });

  it.each(["/estudar", "/admin", "/turma/entrar?codigo=RAIO-7K2", "/privacidade#retencao", "/"])(
    "accepts internal path %j unchanged",
    (value) => {
      expect(safeRedirectPath(value)).toBe(value);
    },
  );

  it("uses the given fallback", () => {
    expect(safeRedirectPath("//evil.example", "/perfil")).toBe("/perfil");
  });

  it("rejects absurdly long input", () => {
    expect(safeRedirectPath(`/${"a".repeat(3000)}`)).toBe("/inicio");
  });
});
