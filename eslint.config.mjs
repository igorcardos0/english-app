import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

// Scripts Node de ferramentas (build de tokens do design, validador de conteúdo) não são componentes nem hooks
// React: as regras `react-hooks/*` dariam falso positivo em qualquer função chamada `useX` (ex.: `useOf`).
// As demais regras (JS, import, TypeScript) continuam valendo nesses diretórios.
const NODE_TOOLING_FILES = ["design/**/*.{js,mjs,cjs,ts,mts}", "content/**/*.{js,mjs,cjs,ts,mts}"];
const reactHooksRulesOff = Object.fromEntries(
  nextVitals
    .flatMap((config) => Object.keys(config.rules ?? {}))
    .filter((rule) => rule.startsWith("react-hooks/"))
    .map((rule) => [rule, "off"]),
);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    name: "bitenglish/node-tooling-scripts",
    files: NODE_TOOLING_FILES,
    rules: reactHooksRulesOff,
  },
  // Desliga regras de estilo que conflitam com o Prettier (deve ser o último bloco de regras).
  prettier,
  globalIgnores([
    // Ignorados por padrão no eslint-config-next (redeclarados porque globalIgnores os substitui).
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Saídas de teste e tipos gerados.
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    "playwright/.cache/**",
    "supabase/types/**",
    // Documentação: evidências e PoCs de outras áreas não fazem parte do app.
    "docs/**",
  ]),
]);

export default eslintConfig;
