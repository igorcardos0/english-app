STATUS: APROVADO_COM_RESSALVAS
Tarefa: O0-DS-02 | Lead: lead-design

## Delegações

| Sub | Frente | Resultado |
|---|---|---|
| (nenhum) | Tipo CORRECAO: o lead corrige pessoalmente (PROTOCOLO §2) | n/a |

## Revisão

- Itens 1 a 3 do briefing atendidos. Ressalva: o banco (`supabase/**`, dono lead-dados) ainda usa chaves provisórias de emblema, em conflito com D-A13 (ver Pendências).

## Correções feitas pelo lead

- `design/svgo.config.mjs` — `export default {…}` virou `const config = {…}; export default config;` (regra `import/no-anonymous-default-export`). Comportamento idêntico: o módulo carrega e exporta o mesmo objeto (`multipass`, `js2svg`, 4 plugins).
- `docs/design/ux/jogos/README.md` — a regra em prosa "slug × `game_types.code`" virou tabela exata de 12 linhas, conferida contra o seed (ver abaixo). Nenhum asset renomeado.

## Mapeamento slug do jogo → `game_types.code` (conferido contra `supabase/migrations/20261029120200_content.sql:158-169`)

| Slug (rota, spec, ícone) | `game_types.code` | Ícone claro + escuro | Spec |
|---|---|---|---|
| `memory` | `memory` | ok | ok |
| `word-search` | `word_search` | ok | ok |
| `hangman` | `hangman` | ok | ok |
| `word-scramble` | **`scramble`** | ok | ok |
| `match-pairs` | `match_pairs` | ok | ok |
| `quick-quiz` | `quick_quiz` | ok | ok |
| `fill-blank` | `fill_blank` | ok | ok |
| `picture-word` | `picture_word` | ok | ok |
| `crossword` | `crossword` | ok | ok |
| `sentence-order` | `sentence_order` | ok | ok |
| `true-false` | `true_false` | ok | ok |
| `type-translation` | `type_translation` | ok | ok |

Única exceção à regra "trocar `-` por `_`": `word-scramble` ↔ `scramble`. O banco, o seed e os testes pgTAP usam `scramble` (não `word_scramble`). O exemplo `word_scramble` de D-A13 não corresponde ao banco atual.

## Chaves de emblema

- `docs/design/icones.md` §7 e `docs/design/ux/README.md`: `emblem_symbol` ∈ {crown, flame, lightning, mountain, planet, rocket, stars, wave}; `emblem_color` ∈ {full, gray, navy}. Já corretos, sem edição.
- `public/brand/emblems/`: 24 arquivos = 8 símbolos × 3 cores, nomes idênticos a `<symbol>-<color>.svg` (conferido por script).

## Evidências finais

- `pnpm lint` → exit 0 (`eslint . --max-warnings=0`, zero warnings).
- `pnpm format:check` → exit 0 ("All matched files use Prettier code style!").
- `node design/scripts/check-brand.mjs` → exit 0 (243 arquivos, 212 SVG, termos proibidos: 266 caminhos e 231 textos limpos).
- `node -e "import('./design/svgo.config.mjs')…"` → objeto com `multipass`, `js2svg`, `plugins` (4).
- `node design/tokens/build.mjs` rodado como sanidade → "Gerado src/styles/tokens.css (984 linhas)" (regeneração determinística do contrato; nenhum conteúdo de design alterado).

## Contratos publicados/alterados

- `docs/design/ux/jogos/README.md` — mapa slug × `game_types.code` agora em tabela (sem mudança de valores).
- `design/svgo.config.mjs` — só estilo de export.

## Pendências, riscos e dependências de outras áreas

1. **Conflito banco x D-A13 (lead-dados, fora do meu escopo):** as chaves de emblema no banco ainda são as provisórias.
   - `supabase/migrations/20261029120100_profiles_classes.sql:216-219`: `emblem_symbol in ('bolt','rocket','crown','planet','flame','wave','mountain','star')` e `emblem_color in ('gold','teal','violet')`.
   - `supabase/migrations/20261029120800_functions_admin.sql:495-496`: mesma lista em `admin_create_class`.
   - `supabase/seed.sql:175` e testes `supabase/tests/01_rls_profiles_classes.test.sql:106`, `20_classes_join.test.sql:23,28`, `30_admin_rpcs.test.sql:219-220`, `_helpers/helpers.psql:366` usam `bolt`/`gold`/`violet`.
   - Faltam no banco: `lightning`, `stars`, `full`, `gray`, `navy`. Sobram: `bolt`, `star`, `gold`, `teal`, `violet`. Sem correção, o EmblemPicker do frontend (que usa as chaves de D-A13) será rejeitado por `admin_create_class` (`INVALID_ARGUMENT`).
   - Sugestão: CORRECAO ao lead-dados trocando as listas e fixtures pelas chaves de D-A13; `supabase/types/database.ts` é regenerado depois.
2. **Código do jogo embaralhado:** decisão do techlead. Opção A (menor custo): manter `scramble` no banco e corrigir o exemplo de D-A13. Opção B: lead-dados renomeia para `word_scramble` (seed, 5 arquivos de teste, `content/`); aí só a linha `word-scramble` do mapa acima muda. Hoje o design e o banco estão coerentes entre si em `scramble`.
3. Observação: `src/styles/tokens.css` aparece como não rastreado no git porque nada foi commitado ainda (commit local por onda, D-A10); não é pendência de design.
