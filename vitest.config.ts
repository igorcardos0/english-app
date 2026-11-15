import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Resolve o alias `@/*` a partir do tsconfig.json (suporte nativo do Vite 8).
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "tests/e2e/**", ".next/**"],
    restoreMocks: true,
    unstubEnvs: true,
    // Partidas inteiras dos tabuleiros (ex.: crossword/board.test.tsx) e a varredura de public/emoji levam ~5 s com a
    // instrumentação do v8 ou com a máquina carregada; o padrão de 5 s as tornava intermitentes (O4-QA-01.2).
    testTimeout: 15_000,
    // Cobertura só com `pnpm test:coverage` (= `vitest run --coverage`); o `pnpm test` e o `verify` não medem.
    coverage: {
      provider: "v8",
      // Lógica dos jogos e camada de dados/regras do app (O4-QA-01.2). Componentes e rotas ficam com o E2E.
      include: ["src/games/**/logic.ts", "src/lib/**"],
      exclude: [
        // Os próprios testes.
        "src/**/*.test.{ts,tsx}",
        // Helpers de teste (fake do Supabase, harness do motor de jogo) — não são código do app.
        "**/testing/**",
        // Fixture dos testes do Início/Perfil ("não é importado pelo app", diz o próprio arquivo).
        "src/lib/progress/test-data.ts",
        // Só tipos (sem código executável).
        "src/lib/study/types.ts",
        "src/lib/supabase/types.ts",
        // Só re-export de ./init-script e ./preferences (medidos nos próprios arquivos).
        "src/lib/theme/index.ts",
      ],
      reporter: ["text-summary", "html", "json-summary"],
      reportsDirectory: "coverage",
      thresholds: {
        "src/games/**/logic.ts": { lines: 80, branches: 80 },
        // Branches de src/lib: piso medido em 2026-11-01 (relatório O4-QA-01.2).
        "src/lib/**": { lines: 80, branches: 85 },
      },
    },
  },
});
