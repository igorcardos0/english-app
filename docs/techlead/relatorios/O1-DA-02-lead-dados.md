# Relatório O1-DA-02 — Pacote de conteúdo gerado por IA

STATUS: **APROVADO_COM_RESSALVAS**
Tarefa: O1-DA-02 | Lead: lead-dados | Data: 2026-11-01 | Nenhum commit feito.

As ressalvas não bloqueiam a Onda 2: `get_study_path` em ~50 ms com dados reais (meta interna de 50 ms no limite; RNF-03 folgado),
36 avisos V18 (CEFR estimado acima do nível) e o V14 conferido pelo critério RGI, sem a pasta dos SVG (P4, do frontend/design).

## 1. Critérios de aceite do briefing

| Critério | Resultado | Evidência |
|---|---|---|
| Validador 100 % verde | ✅ | `node content/validate.ts --final --db-parity` → exit 0, **0 erros**, 36 avisos (todos V18) |
| `pnpm db:reset` carrega o pacote completo | ✅ | `Seeding data from supabase/seed/content.sql…` → 5 níveis, 60 etapas, 600 palavras, 600 `stage_words`, 300 frases, 360 entries de cruzadas, todos publicados |
| `pnpm db:test` continua PASS | ✅ | `Files=22, Tests=1388, Result: PASS` (com o arquivo novo `80_content_games`, 138 asserções) |
| 60 etapas jogáveis em ≥ 3 jogos | ✅ (60 × 12) | No servidor, `stage_game_compat` dá 12 jogos compatíveis em todas as 60 etapas (mín = máx = 12) e 60/60 layouts de cruzadas válidos. Paridade TS × SQL (V21) verde |
| Nenhum commit | ✅ | `git log` → "does not have any commits yet" |
| PLANO: ≥ 6 aptas a caça-palavras/cruzadas e ≥ 4 com emoji por etapa | ✅ | V13 sem erro; mínimo por etapa: 7 aptas e 4 com emoji |

## 2. Delegações

| Sub | Frente | Resultado |
|---|---|---|
| `dados-modelagem` (O1-DA-02.1) | Migration `20261101120000_content_games.sql`: `game_types.min_apt`; tabela `stage_crossword_entries` (RLS e audit iguais a `stage_words`); `stage_crossword_layout()` e `stage_game_compat()` internas; `get_stage_content` com `compatible_games`, `suggested_games`, `crossword` e `game_types[].apt/min_apt/compatible`; `get_study_path` com `stages[].compatible_games`. pgTAP `80_content_games` (138), inventário de `00_schema_privileges`, `database.ts`, `config.toml` (`sql_paths`), `seed.sql` sem conteúdo de exemplo, `modelo.md` 1.4 | Aprovado. A ressalva dele (reset com `content.sql` presente) foi fechada por mim |
| `dados-pipelines` (O1-DA-02.2) | `content/lib/**` (validador JSON Schema estrito sem dependência, regras de aptidão, gerador determinístico de cruzadas, Twemoji/RGI, psql, hash), `validate.ts` (V01–V21), `review.ts`, `import.ts` (`--dry-run`/`--check`/`--out`), 109 testes `node --test`, `conteudo.md` revisado | Aprovado. Equivalência do V01 com `ajv-cli@5.0.0` provada em 30/30 casos. Seed regerado por mim em modo final |
| `dados-warehouse-qualidade` (O1-DA-02.3) | Autoria de `content/levels/l1..l5.json`: 600 palavras e 300 frases, 60 temas, A1 → B1 | Aprovado com 9 correções minhas (§4) |

Fluxo: as 3 frentes rodaram em paralelo, com escopos disjuntos (banco, ferramentas, conteúdo) e DDL e regras de aptidão fixados nos dois
briefings que dependiam deles. Só a modelagem rodou `db reset`. Briefings em `docs/techlead/tarefas/O1-DA-02.{1,2,3}-*.md`.

## 3. Revisão (checklist da área + PROTOCOLO §7)

Checklist da área: **12/12 itens aplicáveis ok**. Três não se aplicam: Prisma (o projeto usa SQL da Supabase CLI, ADR-003), tabelas sem
limite de crescimento (o conteúdo é limitado) e métricas.
- Migration aplicada do zero (`db reset`); rollback documentado no cabeçalho e testado em transação pela modelagem (volta a 32 tabelas e 76 funções).
- Migration aditiva com `lock_timeout`; sem lock longo.
- Nova tabela documentada em `modelo.md` 1.4 (dicionário, RLS, catálogo de funções, ERD).
- Consultas quentes com `EXPLAIN (ANALYZE)` e dados reais, aquecidas, como o aluno do seed:
  - `get_stage_content` 7–13 ms;
  - `get_study_path` 50–54 ms, assim decompostos: `stage_game_compat` das 60 etapas ~33 ms (regex dinâmica de Complete a frase e split
    de letras por palavra) e os 60 layouts ~10 ms;
  - `study_path_rows` 1 ms. Sem Seq Scan relevante: as tabelas de conteúdo somam 1,2 MB.
- Pipeline idempotente (§6.5), refeito por mim: a 2ª execução do `content.sql` dá 0 inserido/atualizado/despublicado/removido nas
  6 tabelas, e o checksum das 6 tabelas é idêntico antes e depois. A despublicação foi testada pela pipelines.
- Seed determinístico: duas gerações com o mesmo SHA-256 (`c65e27db…626e`); `import.ts --check` = 0. Sem dado pessoal (V17 e
  classificação "nenhum").
- Segredos: só a URL padrão pública do Supabase local como fallback; produção só por `SUPABASE_DB_URL` (env).
- Custo: 1,2 MB no banco (0,25 % do plano gratuito); `content.sql` com 418 KB.
- Qualidade de código:
  - `node --test "content/lib/*.test.ts"` → 109/109;
  - `pnpm exec tsc -p content/tsconfig.json` limpo;
  - `pnpm exec eslint content --max-warnings=0` limpo;
  - `pnpm typecheck` do repositório inteiro limpo.
- Escopo: os subs só alteraram o que os briefings permitiam. Extensão deliberada: a modelagem atualizou `docs/dados/modelo.md` (dono:
  lead-dados) para o contrato do banco não ficar defasado. Arquivos recentes fora de `content/`/`supabase/`/`docs/dados` são do
  frontend, que trabalha em paralelo.

## 4. Correções feitas pelo lead (2ª passada EN↔PT das 60 etapas — CORRECAO)

Li as 600 palavras e as 300 frases. Para cada item conferi a tradução e a classe gramatical, se `example_pt` traduz o exemplo, se algum
distrator é sinônimo da resposta, se a pista leva à palavra, se o emoji é inequívoco e se a frase tem uma única ordem correta.
Encontrei 9 problemas e corrigi todos com `fixes.mjs` (scratchpad); depois o validador rodou de novo, inteiro.
- `content/levels/l2.json` › `l2-s11`: **`song`/canção e `music`/música na mesma etapa** são ambíguos em PT-BR, porque "música" também
  traduz *song*. Verdadeiro ou falso marcaria como falsa uma afirmação verdadeira, e Ligar pares teria 2 pares válidos. `song` saiu e
  entrou **`toy`/brinquedo** (🧸, exemplo, distratores e pista novos). A frase `x1` mudou junto e os distratores de `kite` também (*toy* virou palavra da etapa).
- `l2.json` › `l2-s10-x5`: "The new bus is fast." aceita a ordem "The fast bus is new." → **"The bus is very fast."**
- `l5.json` › `report`: o exemplo ("shows the new numbers") puxava para "relatório"; a etapa é Notícias → "I saw a report about the fire on TV."
- `l4.json` › `account`: "conta" duplicava a tradução de `bill` (l3-s05) → **"conta bancária"** (evita par ambíguo na revisão mista).
- Pistas ambíguas: `bread` também servia para *cake*, da mesma etapa; `skirt` também servia para *pants*; `medal` ganhou "around your neck".
- Distrator PT "embora" (não traduz *away*) → "para longe" em `up`, `down` e `near`.
- Veredictos: **900 `ok`** em `content/review/coherence.json`, com hash de cada item, motivo nas 23 decisões registradas e CEFR estimado.
  Aceitos com nota (são o único emoji possível da etapa e não deixam dúvida entre as opções do jogo): ™️ *brand*, 📣 *ad*, 💭 *dream*,
  🤷 *maybe*, 🪮 *comb*, 🍲 *soup*, 🎸 *guitar*.
- `docs/dados/conteudo.md`: changelog "doc 2026-11-01c" e título da §5.5 atualizado (dizia "ainda em andamento").
- `supabase/seed/content.sql` regerado em **modo final** (a pipelines tinha gerado em `--draft`, antes dos veredictos).

## 5. Evidências finais (rodadas por mim, nesta ordem)

- `node content/validate.ts --final` → PASS, 0 erros, 36 avisos (V18).
- `node content/import.ts` → `package_sha256=2c137245…3193`, 5 níveis, 60 etapas, 600 palavras, 300 frases, 360 entries; `--check` → 0.
- `pnpm db:reset` → 12 migrations, `Seeding data from supabase/seed/content.sql`, `seed.sql`, `Finished`.
- Contagens no banco: levels 5/5, stages 60/60, words 600/600, stage_words 600, sentences 300/300, entries 360 em 60 etapas; 60 layouts
  válidos; compatíveis por etapa: mín. 12, máx. 12; 2 usuários e 1 turma do seed preservados.
- `pnpm db:test` → `Files=22, Tests=1388, Result: PASS`.
- `psql -f supabase/seed/content.sql` (2ª vez) → contagens todas 0; checksum das 6 tabelas idêntico.
- `node content/validate.ts --final --db-parity` → PASS (V21: 60 etapas × 12 jogos e entries = layout gerado).
- Como aluno (claims `authenticated`): `get_study_path` → 5 níveis, 12 etapas no L1, `compatible_games` com 12, só a 1ª desbloqueada;
  `get_stage_content(l1-s01)` → 10 palavras, 5 frases, `suggested_games` = `["hangman","match_pairs","quick_quiz"]` (estável entre
  chamadas), `crossword` 7 × 6 com 7 entries.
- Cobertura (`content/reports/coverage.md`), etapas compatíveis por jogo: **60/60 em todos os 12**. Itens aptos no pacote:
  memória 589, caça 536, forca 592, embaralhada 572, pares 600, quiz 600, completar 600, imagem 340, cruzadas 360, ordenar 300,
  V/F 600, digitar 600.

## 6. Contratos publicados/alterados

- `supabase/migrations/20261101120000_content_games.sql` (nova): `game_types.min_apt`, `stage_crossword_entries`, 2 funções internas,
  `get_stage_content` e `get_study_path` estendidas. **Para o frontend (O2)**, os campos novos de `get_stage_content` são `compatible_games`
  (text[]), `suggested_games` (até 3; é o "sorteio fixo" do design: os já concluídos primeiro, depois os compatíveis por hash
  aluno × etapa), `crossword` (`{rows, cols, entries[{word_id, number, direction, start_row, start_col, length}]}` ou `null`) e
  `game_types[].apt/min_apt/compatible`. Na trilha, `stages[].compatible_games`. Os campos antigos continuam iguais.
- `supabase/types/database.ts` regenerado.
- `supabase/config.toml` (`sql_paths = ["./seed/content.sql", "./seed.sql"]`) e `supabase/seed.sql` (só usuários e turma).
- `content/levels/l1..l5.json`, `content/review/coherence.json`, `content/reports/{validation.json,coverage.md}`, `supabase/seed/content.sql`.
- `content/validate.ts`, `content/import.ts`, `content/review.ts`, `content/lib/**`, `content/tsconfig.json`.
- `docs/dados/conteudo.md`: §2, §6, §7.1–7.3, §8 (V19–V21, modos), §13 (P2, P7 e P8 resolvidos). O `schema.json` continua 1.1.0.
- `docs/dados/modelo.md` 1.4.

## 7. Pendências, riscos e dependências de outras áreas

- **lead-infra:** scripts sugeridos `content:validate` (`node content/validate.ts --final`), `content:import`, `content:check`
  (`node content/import.ts --check`) e `content:test` (`node --test "content/lib/*.test.ts"`), além de um passo de CI com `content:check`.
  Não editei o `package.json` porque o frontend trabalhava em paralelo.
- **lead-frontend / lead-design (P4, P5):** definir a pasta dos SVG Twemoji self-hosted e exibir o crédito CC BY 4.0. Com a pasta
  definida, rodar o validador com `TWEMOJI_DIR` para conferir os 340 emoji (hoje a conferência é pelo critério RGI do Unicode do Node 24,
  que o Twemoji 17 cobre).
- **lead-frontend (O2):** consumir `suggested_games`, `compatible_games` e `crossword`. O `complete_game_session` continua aceitando
  quaisquer 3 tipos distintos para concluir a etapa; o servidor não força os sugeridos. Se o produto quiser forçar, é uma tarefa pequena
  de dados.
- **Desempenho (BAIXA):** `get_study_path` leva ~50 ms aquecida com o pacote real. Se a trilha aparecer nas métricas, o caminho é
  pré-calcular os traços de cada palavra em colunas geradas de `words`, como `fill_ok` e as letras distintas, o que elimina a regex
  dinâmica por chamada.
- **V18 (aviso):** 36 palavras com CEFR estimado um nível acima do arquivo:
  - L2: 13 concretas com emoji (comb, jar, teapot, medal…);
  - L3: 7;
  - L4: 13;
  - L5: atom, refund, rumor.
  A progressão continua crescente. É candidato a ajuste fino quando houver dados de erro dos alunos (RF-25).
- **Layout × edição do admin:** o banco confere as regras a–f. O gerador também exige que as sequências formem palavras e que o layout seja
  conexo. Se o admin alongar uma palavra sem gerar conflito de letra, o layout continua "válido" para o banco. O risco é baixo; a
  "regra g" fica registrada para quando a edição no admin existir (O3).
- **P1** (registro de execuções do import, para detectar edição do admin entre imports): continua aberto, como previsto no contrato.
- `content/reports/validation.json` muda `generated_at` a cada execução (diff de 1 linha).
