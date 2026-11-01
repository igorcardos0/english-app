// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock("@/lib/auth/dal", () => ({ getSessionUser: async () => mocks.user }));

const { GET } = await import("./route");

async function open(codigo: string) {
  const request = { nextUrl: new URL(`http://localhost:3100/t/${codigo}`) } as never;
  const response = await GET(request, { params: Promise.resolve({ codigo }) });
  return { status: response.status, location: response.headers.get("location") ?? "" };
}

beforeEach(() => {
  mocks.user = null;
});

describe("GET /t/[codigo] (deep link de convite, navegacao.md §7)", () => {
  it("deslogado vai para o cadastro com o código normalizado", async () => {
    expect(await open("raio7k2")).toEqual({
      status: 307,
      location: "http://localhost:3100/cadastrar?codigo=RAIO-7K2",
    });
  });

  it("logado vai para Entrar numa turma com o código", async () => {
    mocks.user = { id: "u1" };
    expect((await open("RAIO-7K2")).location).toBe(
      "http://localhost:3100/turma/entrar?codigo=RAIO-7K2",
    );
  });

  it("código malformado nunca é ecoado", async () => {
    for (const raw of ["%3Cscript%3E", "abc", "RAIO-7K2-EXTRA", "%E0%A4%A"]) {
      expect((await open(raw)).location).toBe("http://localhost:3100/cadastrar");
    }
    mocks.user = { id: "u1" };
    expect((await open("x")).location).toBe("http://localhost:3100/turma/entrar");
  });

  it("sem cache compartilhado nem indexação", async () => {
    const request = { nextUrl: new URL("http://localhost:3100/t/raio7k2") } as never;
    const response = await GET(request, { params: Promise.resolve({ codigo: "raio7k2" }) });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });
});
