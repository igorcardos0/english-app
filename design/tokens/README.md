# design/tokens

Tokens de design do BitEnglish (W3C DTCG, Format Module 2025.10). Node puro, sem dependências.

| Arquivo | Papel |
|---|---|
| `tokens.json` | Fonte da verdade. Camadas `primitive` → `semantic` → `component`. `$value` = tema claro; tema escuro em `$extensions["app.bitenglish"].modes.dark`; movimento reduzido em `modes["reduced-motion"]`; `$extensions["app.bitenglish"].css` só troca a saída CSS. |
| `build.mjs` | Gera `src/styles/tokens.css`. `--check` para CI. `--tokens`/`--out` para testes. Falha (código 1) com alias quebrado, ciclo, `$type` desconhecido ou valor inválido, citando o caminho do token. |
| `contrast.mjs` | Razão WCAG de cada par fg/bg usado, nos dois temas; código 1 se algum reprovar; `--write` atualiza `docs/design/brand-guide.md`. |
| `scales.mjs` | Gera as escalas 50–950 (OKLCH → hex com mapeamento de gamut) em `primitive.color`. `--write` / `--check`. |
| `lib/color.mjs` | sRGB ↔ OKLab/OKLCH, mapeamento de gamut, luminância e contraste WCAG. |
| `lib/tokens.mjs` | Leitura, validação de `$type`, resolução de aliases com detecção de ciclo e referência quebrada. |

Fluxo para mudar um token: edite `tokens.json` (ou rode `scales.mjs --write` se mudou o método das escalas) →
`node design/tokens/build.mjs` → `node design/tokens/contrast.mjs --write` → confira a prévia em `docs/design/previews/brand/`.
Guia completo: `docs/design/brand-guide.md`.
