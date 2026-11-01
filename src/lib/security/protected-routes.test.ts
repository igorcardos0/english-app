// @vitest-environment node
import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "@/lib/auth/redirect";

import { isProtectedPath, PROTECTED_PREFIXES, signInSearch } from "./protected-routes";

describe("isProtectedPath", () => {
  it.each([...PROTECTED_PREFIXES])("protects %s and its subpaths", (prefix) => {
    expect(isProtectedPath(prefix)).toBe(true);
    expect(isProtectedPath(`${prefix}/qualquer/coisa`)).toBe(true);
  });

  it.each([
    "/",
    "/termos",
    "/privacidade",
    "/offline",
    "/entrar",
    "/cadastrar",
    "/recuperar-senha",
    "/auth/callback",
    "/conta-bloqueada",
    "/ultimo",
    "/inicioX",
    "/administrar",
    "/api/qualquer",
  ])("does not protect %s", (path) => {
    expect(isProtectedPath(path)).toBe(false);
  });

  it("covers every authenticated area of the plan", () => {
    expect(PROTECTED_PREFIXES).toEqual([
      "/inicio",
      "/estudar",
      "/revisao",
      "/jogos",
      "/ranking",
      "/chat",
      "/perfil",
      "/onboarding",
      "/turma",
      "/u",
      "/tutor",
      "/admin",
    ]);
  });
});

describe("signInSearch", () => {
  it("keeps the slash readable", () => {
    expect(signInSearch("/inicio", "")).toBe("?voltar=/inicio");
  });

  it("encodes the original query so it stays a single parameter", () => {
    const search = signInSearch("/ranking", "?aba=turmas&periodo=mes");
    expect(search).toBe("?voltar=/ranking%3Faba%3Dturmas%26periodo%3Dmes");

    const voltar = new URLSearchParams(search).get("voltar");
    expect(voltar).toBe("/ranking?aba=turmas&periodo=mes");
    expect(safeRedirectPath(voltar)).toBe("/ranking?aba=turmas&periodo=mes");
  });

  it("produces a value that the sign-in page accepts as a safe internal path", () => {
    const voltar = new URLSearchParams(signInSearch("/perfil/configuracoes", "")).get("voltar");
    expect(safeRedirectPath(voltar)).toBe("/perfil/configuracoes");
  });
});
