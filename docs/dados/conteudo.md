# Pacote de conteúdo — contrato v1

| Item | Valor |
|---|---|
| Contrato | `content/schema.json`: JSON Schema **draft 2020-12**, `$id` `urn:bitenglish:content:level:v1`, valida **um arquivo de nível** |
| Versão do contrato | `schema_version` **1.1.0** (revisão da O0-DA-02 antes do 1º pacote — ver Changelog) |
| Dono | lead-dados (produzido em O0-DA-01.2 por dados-pipelines) |
| Produtor | O1-DA-02: geração por IA (só no desenvolvimento, ADR-007); ferramentas `content/validate.ts`, `content/import.ts`, `content/review.ts` (O1-DA-02.2) |
| Consumidores | importador → tabelas `levels`, `stages`, `words`, `stage_words`, `sentences` (migration `20261029120200_content.sql`) e `stage_crossword_entries` (`20261101120000_content_games.sql`); frontend dos 12 jogos, via `get_stage_content`/`get_study_path` |
| Classificação LGPD | **nenhum**: o pacote não tem dado pessoal (ver §10) |

## Changelog
- **doc 2026-11-01c** (O1-DA-02, lead-dados) — 1º pacote completo (5 níveis × 12 etapas, 600 palavras, 300 frases, `package_sha256` `2c137245…3193`). 2ª passada EN↔PT feita pelo lead nas 60 etapas: 900 veredictos `ok` em `content/review/coherence.json`, depois de 9 correções no conteúdo (pistas ambíguas, distrator "embora", frase com duas ordens válidas, `song`/`music` ambíguos em PT-BR trocados por `toy`, `account` → "conta bancária", exemplo de `report`). 36 avisos V18 (CEFR estimado acima do nível) registrados no relatório; nenhum erro.
- **doc 2026-11-01b** (O1-DA-02.2, dados-pipelines) — revisão do **documento**; o `schema.json` não muda (arquivo de nível continua **1.1.0**). Ferramentas implementadas: layout real das pastas e comandos (§2); import com `stage_crossword_entries` recalculado por etapa, contagens com `removidos`, `--dry-run`/`--check`/`--out` (§6); regras exatas de aptidão e lado do servidor — `game_types.min_apt`, `stage_game_compat`, `stage_crossword_layout`, campos novos de `get_stage_content`/`get_study_path` (§7.1–7.2) — e o gerador de cruzadas (§7.3); validador com V19–V21, modos `--final`/`--draft`/`--no-db`/`--db-parity`, V01 por validador estrito próprio com prova de equivalência ao `ajv-cli@5.0.0`, V14 detalhada, `coherence.json` com ids `w:`/`s:` e CLI `review.ts` (§8); P2, P7 e P8 resolvidos (§13). Sem mudança de regra para o autor do conteúdo, exceto as metas novas V19 (layout com ≥ 5 palavras) e V20 (≥ 3 jogos compatíveis).
- **1.1.0** (2026-11-01, lead-dados, O0-DA-02 / D-A13) — alinhamento com a tabela de restrições do design (`docs/design/ux/jogos/README.md`): `crossword_clue` passa a ser **inglês simples em ASCII, 3..60** (era PT-BR, 3..80); aptidão por jogo (§7) com os tamanhos do design (grade 7 × 7: caça-palavras e cruzadas com 3..7 letras; forca 3..10 só A–Z; embaralhada 3..8), limites de caracteres por jogo e "mínimo para sortear"; Complete a frase usa só `example_en` (exatamente 1 ocorrência, ≤ 80); Ordene a frase com 3..8 blocos e ≤ 60 caracteres. É mais estrito que 1.0.0, mas **nenhum pacote 1.0.0 foi produzido** (a geração é da O1-DA-02), por isso fica na major 1 em vez de 2.0.0.
- 1.0.0 (2026-10-29, dados-pipelines, O0-DA-01.2) — contrato inicial.

Os campos do pacote têm **exatamente os nomes das colunas** do banco (D6 de `O0-DA-01.1`). As únicas exceções são as estruturais:
`stages[].words[]` vira `stage_words` e `target_word_key` vira `target_word_id`.

---

## 1. Fluxo

```mermaid
flowchart LR
  gen[Geração por IA<br/>no desenvolvimento] --> json[content/levels/l1..l5.json]
  json --> val[content/validate.ts<br/>schema + regras cruzadas + aptidão<br/>+ cruzadas + palavrões + 2ª passada]
  rev[content/review.ts<br/>veredictos do lead] --> coh[content/review/coherence.json] --> val
  val -->|verde| imp[content/import.ts<br/>gera layouts + SQL determinístico]
  val -->|vermelho| rep[content/reports/validation.json<br/>motivo por item]
  imp --> sql[supabase/seed/content.sql]
  sql -->|db reset local / psql em produção<br/>1 transação, upsert por chave natural| db[(levels · stages · words · stage_words<br/>sentences · stage_crossword_entries)]
  db --> rpc[get_stage_content · get_study_path<br/>stage_game_compat · stage_crossword_layout] --> games[12 jogos]
  db -.->|--db-parity, V21| val
```

**Padrão escolhido: lote completo (*full snapshot*) idempotente, sob demanda.** O pacote é pequeno (cerca de 0,4 MB,
600 palavras e 300 frases), muda raramente (só numa nova rodada de geração) e precisa ser **coerente como um todo**: uma etapa
com 9 palavras quebra os jogos. Por isso a validação é **tudo ou nada**. Pacote com qualquer erro não é importado, e o
relatório de validação funciona como *dead-letter*: cada item rejeitado aparece com o motivo, nada some em silêncio. CDC,
streaming e cargas incrementais não se aplicam aqui: a fonte é um arquivo versionado no git, não um banco vivo.

| Fonte | Padrão | Frequência / latência | Chave de idempotência | Volume estimado | SLA de freshness |
|---|---|---|---|---|---|
| `content/levels/*.json` (git) | Snapshot completo validado → SQL gerado → upsert transacional + despublicação | Sob demanda: `db reset` local, deploy de conteúdo em produção (manual) | `levels.code`, `stages.key`, `words.key`, `sentences.key`; `stage_words (stage_id, word_id)`; `stage_crossword_entries (stage_id, word_id)` | 5 níveis · 60 etapas · 600 palavras · 300 frases · 600 linhas em `stage_words` · ~360 em `stage_crossword_entries` (5–7 por etapa); SQL gerado ≈ 0,4 MB | Não se aplica: o conteúdo fica disponível no import seguinte ao merge |

---

## 2. Layout de pastas e comandos

```
content/
├── schema.json                 # contrato do arquivo de nível (1.1.0)
├── tsconfig.json               # estende o da raiz; checa só esta pasta (inclui erasableSyntaxOnly)
├── levels/
│   └── l1.json … l5.json       # pacote: 1 arquivo por nível, nome = "l" + level.position (O1-DA-02.3)
├── validate.ts                 # CLI do validador (§8)
├── import.ts                   # CLI do importador (§6): gera supabase/seed/content.sql
├── review.ts                   # CLI da 2ª passada EN↔PT (§8.3), usada pelo lead
├── review/
│   └── coherence.json          # veredictos por hash de item, ids w:<word.key> e s:<sentence.key> (lead)
├── reports/                    # gerados pelo validador, versionados para revisão no PR
│   ├── validation.json         # relatório de validação (§8.4)
│   └── coverage.md             # cobertura etapa × jogo (§7)
└── lib/                        # módulos puros, testados com node --test
    ├── schema.ts               # validador JSON Schema estrito do subconjunto usado (V01)
    ├── rules.ts                # norm(), palavra inteira, aptidão por jogo, cobertura
    ├── crossword.ts            # gerador determinístico de layout + validateLayout() (V19)
    ├── twemoji.ts              # V14
    ├── db.ts                   # banco local via psql (game_types, contains_profanity, paridade V21)
    ├── hash.ts                 # JSON canônico + SHA-256 (package_sha256, hash de item)
    ├── validator.ts            # motor V01–V21 (puro: o banco entra por parâmetro)
    ├── sql.ts                  # gerador do SQL do import
    ├── report.ts · package.ts · run.ts · types.ts
    └── *.test.ts · test-fixtures.ts
supabase/seed/content.sql       # GERADO pelo import.ts; nunca editar à mão
```

TypeScript executado direto pelo Node 24 (type stripping: só sintaxe apagável, imports relativos com `.ts`). Zero dependências.

| Comando | O que faz | Saída |
|---|---|---|
| `node content/validate.ts` | valida o pacote em `--final` (padrão) | console + `content/reports/{validation.json,coverage.md}`; exit 0/1/2 |
| `node content/validate.ts --draft` | pacote parcial (dev); V16 sem veredicto vira aviso | idem |
| `node content/validate.ts --db-parity` | depois do import: V21 (TS × `stage_game_compat` e `stage_crossword_entries`) | idem |
| `node content/validate.ts --no-db` | só desenvolvimento: V15/V20 "não executadas", status nunca verde (exit 1) | idem |
| `node content/import.ts` | valida (mesmo modo) e gera `supabase/seed/content.sql` | arquivo; log no stderr |
| `node content/import.ts --dry-run` | SQL que termina em `rollback` | stdout (ou `--out`); o arquivo versionado não é tocado |
| `node content/import.ts --check` | regenera em memória; exit 1 se o arquivo estiver ausente/desatualizado (aceita `--no-db`) | log |
| `node content/review.ts pending [--stage l1-s01]` | itens sem veredicto válido para o hash atual | stdout |
| `node content/review.ts set <arquivo.json>` · `prune` | grava veredictos (hash calculado na hora) · remove ids que saíram do pacote | `content/review/coherence.json` |
| `node --test "content/lib/*.test.ts"` | testes unitários | — |
| `pnpm exec tsc -p content/tsconfig.json` · `pnpm exec eslint content --max-warnings=0` | typecheck e lint só desta pasta | — |

Opções comuns: `--dir <pasta de níveis>` e `--review <coherence.json>` (testes com pacotes no scratchpad); `validate.ts --reports <pasta>`;
`import.ts --out <caminho>`. Variáveis de ambiente (opcionais, nenhuma é segredo no dev): `SUPABASE_DB_URL` (padrão: o Supabase local
`postgresql://postgres:postgres@127.0.0.1:55322/postgres`; em produção só via ambiente) e `TWEMOJI_DIR` (pasta com os SVG, para a V14
conferir a existência do arquivo). O acesso ao banco usa o `psql` do PATH ou, sem ele, `docker exec -i supabase_db_english-app psql`.

Seeds: `supabase/config.toml` tem `[db.seed] sql_paths = ["./seed/content.sql", "./seed.sql"]` (P2, feito na O1-DA-02.1) e o
`seed.sql` não traz mais conteúdo de exemplo. Scripts sugeridos para o `package.json` (decisão do lead-infra):
`"content:validate": "node content/validate.ts"`, `"content:import": "node content/import.ts"`,
`"content:check": "node content/import.ts --check"`, `"content:test": "node --test \"content/lib/*.test.ts\""`.

---

## 3. Versionamento

- `schema_version` segue semver e se refere ao **contrato**, não ao conteúdo. Este schema aceita somente `1.x.y`.
- O conteúdo é versionado pelo git. O importador calcula o `package_sha256`: SHA-256 da concatenação, sem separador e em
  ordem de nome de arquivo, do JSON canônico de cada `levels/*.json` (depois de `JSON.parse`, chaves ordenadas recursivamente,
  sem espaços; `content/lib/hash.ts`). Esse hash vai para o log, para o `validation.json` e para o cabeçalho do SQL gerado.

| Mudança | Exemplo | Versão | Ação |
|---|---|---|---|
| Texto de `title`/`description` do schema, exemplos | corrigir descrição | patch (1.0.**1**) | só o schema |
| Campo novo **opcional** | `words.audio_hint` opcional | minor (1.**1**.0) | schema + importador passam a mapear o campo; arquivos antigos continuam válidos |
| Campo novo obrigatório, renomear/remover campo, mudar tipo, **apertar** regra (ex.: `en` 40→30) | `distractors_en` com 4 itens | **major (2.0.0)** | novo schema (`$id …:v2`), migração SQL se a coluna mudar, importador aceita só a major nova, pacote regerado ou migrado por script, ADR curto |

- O importador recusa arquivo com major diferente da que conhece (`SCHEMA_VERSION_UNSUPPORTED`).
- Todos os arquivos de um pacote usam a mesma `schema_version` (regra V02).
- **A chave é eterna.** O significado de `words.key` nunca muda, porque o `word_progress` dos alunos aponta para a linha. Se a
  tradução for corrigida, a chave continua a mesma. Se for outra palavra, a chave é nova e a antiga sai do pacote (vira
  despublicada).

---

## 4. Estrutura do arquivo de nível

```
{ schema_version, level: {code, position, cefr, title, description},
  stages: [ { key, position, title,
              words:     [ 10 × {key, en, pt, part_of_speech, emoji, example_en, example_pt,
                                 distractors_en[3], distractors_pt[3], crossword_clue} ],
              sentences: [  5 × {key, position, en, pt, target_word_key} ] } ] }
```

Convenções do schema, válidas para todos os campos:
- **`additionalProperties: false`** em todos os objetos: campo desconhecido é erro.
- **Todos os campos são obrigatórios.** Opcional se escreve como `null` explícito: `level.description`, `word.emoji`,
  `sentence.target_word_key`.
- **Texto de uma linha (`text_line`)**: sem quebra de linha e sem tabulação, sem espaço no início ou no fim e sem espaços
  duplos (`^\S+(?: \S+)*$`). NBSP é recusado.
- **Inglês só em ASCII** (`text_line_ascii`, `^[!-~]+(?: [!-~]+)*$`) em `example_en`, `sentence.en` e `crossword_clue`: nada de `’` ou `“`
  tipográficos, que quebram os jogos de digitar e de ordenar.
- **Comprimentos** contam pontos de código Unicode, a mesma conta do `char_length` do Postgres.

---

## 5. Dicionário de campos e destino

Coluna "Validador" = regra extra de `content/validate.ts` (IDs da §8). "Destino" = `tabela.coluna`.

### 5.1 Raiz e nível

| Campo | Tipo | Regra no schema | Validador | Exemplo | Destino |
|---|---|---|---|---|---|
| `schema_version` | string | `^1\.(0\|[1-9][0-9]*)\.(0\|[1-9][0-9]*)$` | V02 | `"1.0.0"` | não persistido (log do import + cabeçalho do SQL) |
| `level.code` | string | `^L[1-9][0-9]?$` | V03: `= "L" + position` e casa com o nome do arquivo | `"L1"` | `levels.code` (UNIQUE, chave do upsert) |
| `level.position` | integer | 1..20 | V03: contíguo 1..N no pacote | `1` | `levels.position` (UNIQUE) |
| `level.cefr` | string | enum `A1, A2, B1, B2` | V04: não decresce com `position` | `"A1"` | `levels.cefr` |
| `level.title` | string | `text_line`, 1..60 | V17 | `"Primeiros passos"` | `levels.title` |
| `level.description` | string \| null | `text_line`, 1..200, ou `null` | V17 | `"Palavras do dia a dia…"` | `levels.description` (NULL permitido) |
| (derivado) | — | — | — | — | `levels.published = true` |

### 5.2 Etapa (`stages[]`, 1..30 itens no schema; exatamente 12 no pacote final, regra V05)

| Campo | Tipo | Regra no schema | Validador | Exemplo | Destino |
|---|---|---|---|---|---|
| `key` | string | `^l[1-9][0-9]?-s(0[1-9]\|[12][0-9]\|30)$` | V05: `= "l" + level.position + "-s" + pad2(position)` | `"l1-s01"` | `stages.key` (UNIQUE, chave do upsert) |
| `position` | integer | 1..30 | V05: único e contíguo 1..k no nível | `1` | `stages.position` (UNIQUE `(level_id, position)`) |
| `title` | string | `text_line`, 1..60 | V17 | `"Comida e bebida"` | `stages.title` |
| `words` | array | exatamente 10 `word` | V06–V10, V13 | — | `words` + `stage_words` |
| `sentences` | array | exatamente 5 `sentence` | V08, V11, V12 | — | `sentences` |
| (derivado) | — | — | — | — | `stages.level_id` = `levels.id` do `level.code` do arquivo; `stages.published = true` |

### 5.3 Palavra (`stages[].words[]`, exatamente 10)

| Campo | Tipo | Regra no schema | Validador | Exemplo | Destino |
|---|---|---|---|---|---|
| `key` | string | slug `^[a-z0-9]+(-[a-z0-9]+)*$`, 1..48 | V06: único no **pacote inteiro**; homógrafo usa sufixo | `"apple"`, `"run-verb"` | `words.key` (UNIQUE, chave do upsert) |
| `en` | string | 1..40, `^[A-Za-z]+(?:[' .-][A-Za-z]+)*\.?$` | V07: `(norm(en), part_of_speech)` único no pacote | `"apple"`, `"ice cream"`, `"T-shirt"` | `words.en` |
| `pt` | string | `text_line`, 1..60 | V16, V17 | `"maçã"` | `words.pt` |
| `part_of_speech` | string | enum `noun, verb, adjective, adverb, pronoun, preposition, conjunction, interjection, determiner, numeral, phrase` | — | `"noun"` | `words.part_of_speech` (enum `public.part_of_speech`) |
| `emoji` | string \| null | `^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$` ou `null` | V14: o arquivo existe no conjunto Twemoji adotado | `"1f34e"`, `null` | `words.emoji` (mesmo CHECK no banco) |
| `example_en` | string | `text_line_ascii`, 1..160 | V12 (aviso), V17 | `"This apple is sweet."` | `words.example_en` |
| `example_pt` | string | `text_line`, 1..160 | V16, V17 | `"Esta maçã é doce."` | `words.example_pt` |
| `distractors_en` | string[3] | exatamente 3, `uniqueItems`, cada um `en_term` | V09: únicos e ≠ `en` sem diferenciar maiúsculas | `["orange","grape","pear"]` | `words.distractors_en text[]` (CHECK `cardinality = 3`) |
| `distractors_pt` | string[3] | exatamente 3, `uniqueItems`, cada um 1..60 | V09: únicos e ≠ `pt` sem diferenciar maiúsculas e acentos; V16: nenhum é tradução válida | `["laranja","uva","pera"]` | `words.distractors_pt text[]` (CHECK `cardinality = 3`) |
| `crossword_clue` | string | `text_line_ascii`, 3..60 (inglês simples) | V10: não contém `en` nem `pt` como palavra inteira | `"A red or green fruit"` | `words.crossword_clue` (CHECK 3..60) |
| (derivado) | — | — | — | — | `words.published = true`; `stage_words(stage_id, word_id, position = índice no array + 1)` |

### 5.4 Frase (`stages[].sentences[]`, exatamente 5)

| Campo | Tipo | Regra no schema | Validador | Exemplo | Destino |
|---|---|---|---|---|---|
| `key` | string | `^l[1-9][0-9]?-s(0[1-9]\|[12][0-9]\|30)-x([1-9]\|10)$` | V08: `= stage.key + "-x" + position`, único no pacote | `"l1-s01-x1"` | `sentences.key` (UNIQUE, chave do upsert) |
| `position` | integer | 1..10 | V08: único na etapa | `1` | `sentences.position` (UNIQUE `(stage_id, position)`) |
| `en` | string | `text_line_ascii`, 1..160 | V11, V17 | `"I eat an apple every day."` | `sentences.en` |
| `pt` | string | `text_line`, 1..160 | V16, V17 | `"Eu como uma maçã todo dia."` | `sentences.pt` |
| `target_word_key` | string \| null | slug ou `null` | V11: palavra **da mesma etapa**, presente em `en` como palavra inteira | `"apple"` | `sentences.target_word_id` = `words.id` da chave (FK `on delete set null`) |
| (derivado) | — | — | — | — | `sentences.stage_id`; `sentences.published = true` |

Colunas que o pacote **não** alimenta: `id` (default `gen_random_uuid()`), `created_at`, e `updated_at` (trigger
`set_updated_at`). `game_types` e `achievements` vêm da migration, não do pacote.

### 5.5 Conferência com o banco (migration `20261029120200_content.sql`; reconferida em 2026-11-01 com o pacote completo carregado por `db reset`, sem violação de CHECK)

Todos os nomes de campo batem 1:1 com as colunas. Em quatro pontos o pacote é **mais estrito** que o banco, de propósito. É
compatível: tudo que o schema aceita, o banco também aceita.

| Regra | Banco (CHECK) | Pacote (schema) |
|---|---|---|
| `levels.description` | ≤ 300 | 1..200 ou `null` |
| `stages.key` | `^l[0-9]{1,2}-s[0-9]{2}$` | `^l[1-9][0-9]?-s(0[1-9]\|[12][0-9]\|30)$` (sem zero à esquerda; etapa ≤ 30) |
| Textos | `char_length(btrim(x))` na faixa | Faixa + sem espaço nas pontas/duplo + inglês só em ASCII |
| Distratores | `cardinality = 3`, sem NULL, `en`/`pt` fora do array (sensível a maiúsculas) | Os mesmos, mais `uniqueItems`; V09 compara sem maiúsculas nem acentos |

Os demais CHECKs coincidem com o schema: `levels.code`/`position`/`cefr`, `stages.position`, `words.key`, `en` 1..40,
`pt` 1..60, `emoji`, exemplos 1..160, `crossword_clue` 3..60, `sentences.position` 1..10, `en`/`pt` das frases 1..160 e
`stage_words.position` 1..30. Na conferência final, a O1-DA-02 roda um `db reset` com o pacote completo, e qualquer CHECK
novo da migration aparece ali.

---

## 6. Import idempotente

### 6.1 Princípios
1. **Snapshot completo.** Cada execução importa **todos** os arquivos `levels/*.json`. Import parcial é proibido: um nível
   ausente seria despublicado.
2. **Upsert pela chave natural** (`levels.code`, `stages.key`, `words.key`, `sentences.key`) com
   `ON CONFLICT … DO UPDATE … WHERE (colunas) IS DISTINCT FROM (novos valores)`. Linha igual não é tocada e não muda
   `updated_at`.
3. **`stage_words` e `stage_crossword_entries` são recalculados por etapa** do pacote: apagam só as linhas das etapas do
   pacote que divergem do pacote (par `(stage_id, word_id, position)`; entry `(stage_id, word_id, number, direction,
   start_row, start_col)`) e inserem as que faltam. A FK `stage_crossword_entries → stage_words on delete cascade` leva junto a
   entry de um par apagado. Etapa que saiu do pacote não é tocada (fica despublicada).
4. **Nada é apagado** de `levels`, `stages`, `words` e `sentences`. Item que saiu do pacote recebe `published = false`. Isso
   preserva o `word_progress`, as `game_sessions` e as `content_reports` que apontam para ele.
5. **Todo item do pacote recebe `published = true`.** Exceção em produção: §6.6.
6. **Uma transação só**, com `pg_advisory_xact_lock` contra imports concorrentes, `lock_timeout` e `statement_timeout`. Se der
   erro, nada muda.
7. **Determinismo.** O SQL embute o pacote com as chaves de objeto ordenadas, os níveis em ordem de `position` e as entries
   das cruzadas em ordem `(stage_key, number, direction)`; o gerador de cruzadas não tem aleatoriedade e o arquivo não tem
   data/hora. O mesmo pacote gera sempre o mesmo arquivo, byte a byte, e rodar o import duas vezes deixa o banco no mesmo
   estado (§6.5).
8. **Sem auditoria.** O import roda como `postgres`, e o trigger `content_audit` só grava quando `auth.uid()` não é nulo (D9).

### 6.2 Por que não há conflito de posição
`levels.position`, `stages (level_id, position)`, `stage_words (stage_id, position)` e `sentences (stage_id, position)` são
UNIQUE **não adiáveis**. O Postgres confere essas constraints linha a linha, então trocar duas posições num mesmo `INSERT`
falharia. O contrato evita o problema amarrando a chave à posição:
`level.code = "L" + position`, `stage.key = l<N>-s<PP>` e `sentence.key = <stage.key>-x<position>` (V03, V05, V08).
Uma mesma posição corresponde sempre à mesma chave. Por isso o upsert nunca move uma linha para uma posição ocupada por outra,
e uma linha despublicada continua "dona" do próprio lugar. Em `stage_words` e `stage_crossword_entries`, apagar antes as
linhas que divergem libera as posições (e os UNIQUE `(stage_id, number, direction)` e `(stage_id, start_row, start_col,
direction)`) antes da inserção.
Consequência: reordenar etapas ou frases muda a chave, a linha antiga fica despublicada e o progresso de etapa
(`stage_progress`) da etapa antiga não passa para a nova. É aceitável no MVP, porque a reordenação depois do lançamento é rara.
O progresso de palavra (`word_progress`) não é afetado.

### 6.3 Algoritmo (`content/import.ts` gera, o Postgres executa)
1. Ler e validar o pacote com o mesmo motor e modo do `validate.ts` (precisa estar verde: sem ERRO e, fora do `--draft`, com
   V15/V20 executadas) e calcular o `package_sha256`.
2. Gerar o layout das cruzadas de cada etapa (§7.3) e `supabase/seed/content.sql` com o pacote **e** os layouts embutidos
   como **um** literal `jsonb` entre `$bitenglish_pkg$` (`{"crossword": [{stage_key, word_key, number, direction, start_row,
   start_col}], "levels": [...]}`). O validador garante que esse marcador não aparece no conteúdo (V17) e o gerador confere
   de novo.
3. No SQL: achatar o documento em tabelas temporárias (`_lv`, `_st`, `_wd`, `_se`, `_cw`), fazer o upsert de `levels` →
   `stages` → `words` → `stage_words` → `stage_crossword_entries` (resolvendo `word_key` → `word_id`) → `sentences`
   (resolvendo `target_word_key`), despublicar o que ficou fora do pacote e terminar com um `SELECT` de contagens.

### 6.4 SQL gerado
A fonte é `content/lib/sql.ts`; o trecho abaixo mostra a estrutura e as partes novas desta revisão.

```sql
-- supabase/seed/content.sql — GERADO por content/import.ts. NÃO EDITAR À MÃO.
-- package_sha256=<hex> schema_version=1.1.0 mode=final
-- crossword_generator=1.0.0            (+ " dry_run=true (termina em rollback)" no --dry-run)
begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';
select pg_advisory_xact_lock(hashtext('bitenglish.content_import'));
create temp table _pkg on commit drop as select $bitenglish_pkg${"crossword":[…],"levels":[…]}$bitenglish_pkg$::jsonb as doc;
-- _lv, _st, _wd, _se e _cw a partir de _pkg; upserts de levels, stages e words com IS DISTINCT FROM (como na 1ª versão)
```

`stage_words` e `stage_crossword_entries` (essas tabelas não têm `updated_at`, então as contagens de inseridos/removidos vão
para a temporária `_cnt`):

```sql
with d as (
  delete from public.stage_words sw
   where sw.stage_id in (select stage_id from _sw)
     and not exists (select 1 from _sw n
                      where n.stage_id = sw.stage_id and n.word_id = sw.word_id and n.position = sw.position)
  returning 1)
insert into _cnt (tabela, removidos) select 'stage_words', count(*) from d;
-- insert … on conflict (stage_id, word_id) do nothing returning 1 → _cnt.inseridos

create temp table _ce on commit drop as
select s.id as stage_id, w.id as word_id, c.number, c.direction, c.start_row, c.start_col
  from _cw c join public.stages s on s.key = c.stage_key join public.words w on w.key = c.word_key;

with d as (
  delete from public.stage_crossword_entries e
   where e.stage_id in (select s.id from public.stages s join _st on _st.key = s.key)
     and not exists (select 1 from _ce n
                      where n.stage_id = e.stage_id and n.word_id = e.word_id and n.number = e.number
                        and n.direction = e.direction and n.start_row = e.start_row and n.start_col = e.start_col)
  returning 1)
insert into _cnt (tabela, removidos) select 'stage_crossword_entries', count(*) from d;

with i as (
  insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
  select stage_id, word_id, number, direction, start_row, start_col from _ce
  on conflict (stage_id, word_id) do nothing   -- quem sobrou é idêntico
  returning 1)
update _cnt set inseridos = (select count(*) from i) where tabela = 'stage_crossword_entries';
```

Depois: upsert de `sentences`, despublicação (`update … set published = false where published and key not in (…)` em
`sentences`, `words`, `stages` e `levels`) e o `SELECT` final, uma linha por tabela, na ordem levels, stages, words,
stage_words, stage_crossword_entries, sentences:
`tabela | inseridos | atualizados | despublicados | removidos | publicados_total` (em `stage_words` e
`stage_crossword_entries`, `publicados_total` = total de linhas). `levels/stages/words/sentences` contam por
`created_at = now()` / `updated_at = now()` (`now()` é constante na transação; `set_updated_at` grava `now()`). Termina em
`commit;`, ou em `rollback;` no `--dry-run`.

### 6.5 Prova de idempotência (critério da O1-DA-02)
1. Carregar o pacote (`pnpm db:reset`, ou `psql -v ON_ERROR_STOP=1 -f supabase/seed/content.sql` no banco local) e rodar
   o **mesmo** arquivo de novo com `psql`.
2. Na segunda execução, as contagens dão `inseridos = atualizados = despublicados = removidos = 0` em todas as tabelas,
   inclusive `stage_words` e `stage_crossword_entries`.
3. O checksum abaixo, tirado antes e depois da segunda execução, é idêntico:

```sql
select 'levels', md5(string_agg(concat_ws('|', code, position, cefr, title, description, published, updated_at), ',' order by code))
  from public.levels
union all select 'stages', md5(string_agg(concat_ws('|', s.key, l.code, s.position, s.title, s.published, s.updated_at), ',' order by s.key))
  from public.stages s join public.levels l on l.id = s.level_id
union all select 'words', md5(string_agg(concat_ws('|', key, en, pt, part_of_speech, emoji, example_en, example_pt,
       distractors_en::text, distractors_pt::text, crossword_clue, published, updated_at), ',' order by key)) from public.words
union all select 'stage_words', md5(string_agg(concat_ws('|', s.key, w.key, sw.position), ',' order by s.key, sw.position))
  from public.stage_words sw join public.stages s on s.id = sw.stage_id join public.words w on w.id = sw.word_id
union all select 'stage_crossword_entries', md5(string_agg(concat_ws('|', s.key, w.key, e.number, e.direction, e.start_row,
       e.start_col, e.created_at), ',' order by s.key, e.number, e.direction))
  from public.stage_crossword_entries e join public.stages s on s.id = e.stage_id join public.words w on w.id = e.word_id
union all select 'sentences', md5(string_agg(concat_ws('|', x.key, x.position, x.en, x.pt, w.key, x.published, x.updated_at), ',' order by x.key))
  from public.sentences x left join public.words w on w.id = x.target_word_id;
```

4. Teste de despublicação: tirar uma palavra e uma frase de uma etapa, num pacote de teste no scratchpad (a frase sai trocando
   `l1-s01-x5` por `l1-s01-x6`, posição 6, porque a chave é amarrada à posição). Depois do import, as duas ficam
   `published=false`, o `word_progress` delas continua lá, e a etapa continua com 10 linhas em `stage_words`, já com a palavra
   substituta. Quando a palavra que saiu estava no layout, as entries da etapa são recalculadas.
5. `node content/validate.ts --db-parity` depois do import confere a V21 (aptidão do TS = `stage_game_compat`; entries do
   banco = layout gerado).

Evidência da execução: `docs/techlead/relatorios/O1-DA-02.2-dados-pipelines.md`.

### 6.6 Execução, edições do admin e runbook
- **Local / CI**: `pnpm db:reset` executa os arquivos de `[db.seed] sql_paths` (§2). Sem `supabase/seed/content.sql`, o
  banco sobe sem conteúdo.
- **Gerar / conferir**: `node content/import.ts` grava o arquivo; `node content/import.ts --check` (CI) sai 1 quando o arquivo
  versionado não corresponde ao pacote (aceita `--no-db`).
- **Produção** (O5-IN-02, só com autorização do usuário): primeiro `node content/import.ts --dry-run --out <tmp>.sql` e
  `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f <tmp>.sql` (termina em `rollback`); o operador revisa as contagens; depois
  `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed/content.sql`. A URL vem só de variável de ambiente e nunca vai
  para o repositório nem para log.
- **Conflito com o admin.** RF-17 permite que o admin edite e despublique conteúdo em produção. Um reimport **sobrescreve** os
  textos e **republica** o que o admin despublicou. Regras do MVP:
  1. Toda correção feita no admin é levada ao pacote (`content/levels/*.json`) **antes** do próximo import.
  2. Item despublicado por moderação **sai do pacote**, ou ganha uma chave nova se for regerado.
  3. Em produção, o import roda primeiro em `--dry-run` e para (exit 2) quando atualizaria ou republicaria uma linha cujo
     `updated_at` seja mais recente que o último import, a não ser que receba `--confirm-overwrite`. A data do último import
     vem do log/cabeçalho ou de uma tabela de execuções (pendência P1; **ainda não implementado**).
  4. Se o admin editar o `en` de uma palavra das cruzadas e quebrar um cruzamento, `stage_crossword_layout` devolve `null` e a
     etapa fica incompatível com `crossword` até o próximo import (defesa do lado do banco).
- **Reprocessar**: rodar o mesmo SQL de novo (é idempotente).
- **Backfill**: não se aplica, porque o snapshot é sempre completo.
- **Rollback de conteúdo**: `git revert` do pacote e novo import. Como nada é apagado, voltar uma versão republica o que tinha
  sido despublicado.
- **Pausar**: não há agendamento; o import só roda quando alguém executa.
- **Log** (stderr do `import.ts`): `package_sha256`, `schema_version`, modo, nº de níveis/etapas/palavras/frases/entries e
  duração; o `psql` mostra as contagens por tabela. O pacote não tem dado pessoal, então o log também não tem.
- **Alerta**: em produção, `despublicados > 0` ou `removidos > 0` não esperado pede revisão humana antes do import real (é o
  `--dry-run`).

---

## 7. Aptidão por jogo

Usada pelo **relatório de cobertura**, pela V13/V20 e, no servidor, pela compatibilidade etapa × jogo e pelo sorteio dos 3 jogos
da etapa. As regras são funções puras dos campos, seguem a tabela "Restrições de conteúdo por jogo" de
`docs/design/ux/jogos/README.md` (D-A13: uma fonte de verdade entre design e dados) e são **idênticas** no TypeScript
(`content/lib/rules.ts`) e no SQL (`public.stage_game_compat`); a V21 confere a igualdade no banco.

### 7.1 Regras exatas
Definições: `L(x)` = nº de pontos de código (`char_length` no Postgres, `Array.from(x).length` no TS) · `LETRAS` = `^[A-Za-z]+$`
(palavras com espaço, hífen, apóstrofo ou ponto não entram nos jogos de grade/letras) · "contém como palavra inteira" =
`(?<![A-Za-z])` + `en` com metacaracteres escapados + `(?![A-Za-z])`, sem diferenciar maiúsculas (`regexp_count(…, 1, 'i')` no SQL)
· blocos da frase = `en` sem **um** caractere final `.`, `?` ou `!`, separado por espaço simples. Só itens **publicados** contam
(no pacote, todos). `apt` = nº de itens aptos da etapa; **compatível** = `apt ≥ game_types.min_apt`.

| Jogo (`game_types.code`, slug) | `apt` = nº de itens em que | `min_apt` (mín. para sortear) | Partida | Campos usados |
|---|---|---|---|---|
| `memory` (`memory`) | `L(en) ≤ 12` e `L(pt) ≤ 12` | 6 | 6 pares | `en`, `pt` (e `emoji`, se houver) |
| `word_search` (`word-search`) | LETRAS e `3 ≤ L(en) ≤ 7` (grade 7 × 7) | 4 | 6 (mín. 4) | `en`, `pt` (lista) |
| `hangman` (`hangman`) | LETRAS e `3 ≤ L(en) ≤ 10` | 4 | 6 | `en`, `pt` (pista) |
| `scramble` (`word-scramble`) | LETRAS, `3 ≤ L(en) ≤ 8` e ≥ 2 letras distintas em `lower(en)` | 4 | 6 | `en`, `pt` (pista) |
| `match_pairs` (`match-pairs`) | **nº de valores distintos de `lower(pt)`** entre as palavras com `L(en) ≤ 16` e `L(pt) ≤ 16` | 5 (revisão: ≥ 4 vencidas) | 10 em 2 rodadas de 5 | `en`, `pt` |
| `quick_quiz` (`quick-quiz`) | `L(en) ≤ 24` e `L(pt) ≤ 24` | 4 (revisão: 1..10 vencidas) | 10 perguntas | `en`, `pt`, `distractors_en`, `distractors_pt` |
| `fill_blank` (`fill-blank`) | `L(example_en) ≤ 80` e `en` aparece **exatamente 1 vez** em `example_en` como palavra inteira | 3 | 5 frases | `example_en`, `example_pt`, `distractors_en` |
| `picture_word` (`picture-word`) | `emoji` não nulo e `L(en) ≤ 16` | 4 | 6 imagens | `emoji`, `en`, `distractors_en` (e `pt` para leitor de tela) |
| `crossword` (`crossword`) | **nº de palavras do layout válido da etapa** (0 sem layout); candidatas: LETRAS e `3 ≤ L(en) ≤ 7` | 5 | 5–7 palavras, ≤ 7 × 7 células | `en`, `crossword_clue` (EN, ≤ 60), layout (§7.3) |
| `sentence_order` (`sentence-order`) | **frase** com `L(en) ≤ 60` e 3..8 blocos | 3 | 4 frases | `sentences.en`, `sentences.pt` |
| `true_false` (`true-false`) | `L(en) ≤ 24` e `L(pt) ≤ 24` (falsas usam o `pt` de outra palavra da etapa) | 4 | 10 afirmações | `en`, `pt` |
| `type_translation` (`type-translation`) | `L(en) ≤ 20` | 4 | 6 | `pt` → digitar `en` |

- O "mín. para sortear" é regra de conteúdo e mora em **`public.game_types.min_apt`** (smallint, 1..30); o antifraude
  (`min_items`/`max_items`/`review_min_items`) só precisa conter as partidas da coluna "Partida" (`docs/dados/gamificacao.md` §3.2,
  teste `72_onda0_decisoes`). O validador lê `min_apt`, `min_items`, `max_items`, `sort_order` e `active` do banco local, nunca de uma
  cópia; só jogos `active` contam.
- **Metas de aceite da O1-DA-02** (erro, bloqueiam): por etapa, **≥ 6 palavras LETRAS 3..7** (aptas a `word_search` e candidatas
  às cruzadas) e **≥ 4 palavras com `emoji`** (V13); **layout de cruzadas com ≥ 5 palavras** (V19); **compatível com ≥ 3 jogos** (V20).
- **Metas recomendadas** (aviso): etapa compatível com os 12 jogos (V20); ≥ 3 frases aptas a `sentence_order` e ≥ 6 palavras aptas
  a `fill_blank` (V13).
- O exemplo da §11 dá, na etapa `l1-s01`: `word_search`=`hangman`=`scramble`=10, `crossword`=7 (layout com 7 das 10 candidatas),
  `picture_word`=8, `fill_blank`=10, `sentence_order`=5 e 10 nos demais jogos. A etapa é compatível com os 12.

### 7.2 Lado do servidor (migration `20261101120000_content_games.sql`, O1-DA-02.1)
- **`public.game_types.min_apt smallint not null`** com os valores da tabela acima.
- **`public.stage_crossword_entries`** `(stage_id, word_id, number 1..30, direction 'across'|'down', start_row 0..6, start_col 0..6,
  created_at)`, PK `(stage_id, word_id)`, FK `(stage_id, word_id)` → `stage_words` on delete cascade, UNIQUE
  `(stage_id, number, direction)` e `(stage_id, start_row, start_col, direction)`, sem `updated_at`. Gravada só pelo importador
  (§6); RLS igual à de `stage_words`.
- **`public.stage_crossword_layout(p_stage_id)`** (interna) → `{"rows","cols","entries":[{"word_id","number","direction",
  "start_row","start_col","length"}]}` (across antes de down, por `number`) ou `null` quando o layout gravado não é válido
  (5..7 entries; palavras publicadas, LETRAS 3..7; cabe em 7 × 7; 1 entry por célula e direção; letras iguais nos cruzamentos; toda
  entry cruza outra). É uma defesa contra edição posterior do admin; o layout do importador é mais estrito (§7.3).
- **`public.stage_game_compat(p_stage_ids uuid[])`** (interna, set-based) → `(stage_id, game_type, sort_order, apt, min_apt,
  compatible)`, uma linha por etapa × jogo ativo, com as regras da §7.1 (`crossword` = nº de entries de `stage_crossword_layout`).
- **`get_stage_content(p_stage_id)`** ganha `compatible_games` (text[], ordem `sort_order`), `suggested_games` (até 3 códigos:
  primeiro os já concluídos pelo aluno na etapa, depois os compatíveis por `md5(uid:stage:code)` — "sorteio fixo", sem escrita),
  `crossword` (= `stage_crossword_layout`, ou `null`) e, em cada `game_types[]`, `apt`, `min_apt` e `compatible`.
- **`get_study_path()`** ganha `compatible_games` (text[], ordem `sort_order`) em cada etapa.

### 7.3 Layout das cruzadas (`content/lib/crossword.ts`, versão do gerador `1.0.0`)
- **Entrada**: as palavras da etapa na ordem do pacote; entram só as candidatas (LETRAS, 3..7; `key` repetida entra uma vez).
  **Saída**: 5 a 7 palavras numa grade ≤ 7 × 7, cada uma com `word_key`, `number`, `direction` (`across`|`down`), `start_row`,
  `start_col` (base 0, layout normalizado no canto 0,0), ou `null` se não houver layout com ≥ 5 palavras (etapa reprovada na V19).
- **Regras de cruzada de verdade** (`validateLayout()`): toda palavra cruza outra e o layout é conexo; letras iguais nos cruzamentos
  (maiúsculas); no máximo 1 palavra por célula e direção; toda sequência horizontal ou vertical de ≥ 2 letras é exatamente uma
  palavra do layout (logo, células antes/depois de cada palavra vazias e nada de palavras paralelas encostadas); numeração em ordem
  de leitura (linha, coluna) das células de início, com o mesmo número para across e down que começam na mesma célula;
  `rows`/`cols` = ocupação real.
- **Busca**: backtracking exaustivo com memorização de estados sobre os layouts construídos acrescentando uma palavra por vez, cada
  uma cruzando o que já está na grade e mantendo a grade válida a cada passo. Critério: mais palavras (teto 7) → menor área
  (linhas × colunas) → ordem estável (lista `(índice da palavra na etapa, direção, linha, coluna)` em ordem lexicográfica: prefere as
  primeiras palavras da etapa, horizontal antes de vertical, posições menores). O critério independe da ordem de visita: mesma
  entrada → mesmo layout, byte a byte. Sem aleatoriedade; teto de 2 milhões de estados por etapa (falha explícita se atingido;
  medido nas etapas do pacote: média ~30 ms, máximo ~250 ms por etapa).
- Mudança no algoritmo ou no critério = nova versão do gerador (cabeçalho do SQL) e reimport; o `--check` acusa a diferença.

---

## 8. Validador (`content/validate.ts`)

### 8.1 Modos e normalização
- `--final` (padrão): exige os níveis **1..5** contíguos e válidos no schema, **12 etapas** em cada um e veredicto `ok`/`duvidoso`
  da 2ª passada para todo item. O critério "100 % verde" da O1-DA-02 vale para este modo.
- `--draft`: aceita pacote parcial (1..30 etapas por nível, níveis faltando ou não contíguos — aviso). V16 sem veredicto vira AVISO.
  As demais regras são as mesmas.
- `--no-db`: só desenvolvimento. V15 e V20 ficam "não executadas" (`rules_not_executed` no relatório) e o status é `incomplete`,
  nunca verde (exit 1). Sem `--no-db`, banco indisponível = **exit 2** com mensagem clara (ex.: "coluna game_types.min_apt ausente:
  rode pnpm db:reset"; "banco local indisponível (rode pnpm db:start)").
- `--db-parity`: acrescenta a V21 (depois do import).
- `norm(s)` = `NFKD`, remove marcas diacríticas (`\p{M}`), minúsculas, `trim`, espaços colapsados. Serve para comparações de igualdade.
- Severidades: **ERRO** faz o validador sair com código 1, e o import não roda. **AVISO** vai para o relatório, mas não bloqueia.
- Arquivo com JSON inválido ou reprovado no schema (V01) fica fora das regras seguintes (aviso V01 com a contagem); o pacote já está
  vermelho por causa dele.

### 8.2 Regras

| ID | Regra | Severidade |
|---|---|---|
| V01 | Cada arquivo é JSON válido e valida contra `content/schema.json` (draft 2020-12, modo strict, todos os erros) | ERRO |
| V02 | Todos os arquivos têm a mesma `schema_version`, com major suportada pelo importador (`SCHEMA_VERSION_UNSUPPORTED`) | ERRO |
| V03 | `level.code = "L" + level.position`; arquivo `l<position>.json`; `code` e `position` únicos; `--final`: níveis 1..5 (em `--draft`, buraco na sequência é aviso) | ERRO |
| V04 | Progressão de nível: `cefr` não decresce com `position` (ERRO); diferente do mapa recomendado L1 A1, L2 A1, L3 A2, L4 A2, L5 B1 (AVISO) | ERRO / AVISO |
| V05 | Etapas: `key = l<N>-s<PP>`; `position` único; contíguo 1..k (`--final`: ERRO; `--draft`: AVISO); `--final`: k = 12 | ERRO |
| V06 | `word.key` único no **pacote inteiro** (a mesma palavra não aparece em duas etapas) | ERRO |
| V07 | `(norm(en), part_of_speech)` único no pacote. Mesmo `en` com classe diferente (homógrafo, `run`/`run-verb`) gera **aviso** | ERRO / AVISO |
| V08 | Frases: `key = <stage.key>-x<position>`; `key` único no pacote; `position` único na etapa | ERRO |
| V09 | Distratores: os 3 são diferentes entre si e diferentes da resposta, comparando com `norm()` (`distractors_en` × `en`, `distractors_pt` × `pt`) | ERRO |
| V10 | `crossword_clue` não contém `en` nem `pt` como palavra inteira (com `norm()`; fronteira = letra ou dígito Unicode) | ERRO |
| V11 | `target_word_key` existe **na mesma etapa** e `sentence.en` contém o `en` dessa palavra como palavra inteira | ERRO |
| V12 | `example_en` contém `en` como palavra inteira exatamente 1 vez e tem ≤ 80 caracteres. Se não, aviso: a palavra não é apta a `fill_blank` | AVISO |
| V13 | Por etapa: ≥ 6 palavras LETRAS 3..7 e ≥ 4 com `emoji` (ERRO); < 3 frases aptas a `sentence_order` ou < 6 aptas a `fill_blank` (AVISO). A incompatibilidade com algum jogo é reportada pela V20 | ERRO / AVISO |
| V14 | `emoji` não nulo é um nome de arquivo Twemoji canônico de emoji RGI (§8.5); com `TWEMOJI_DIR`, o `<emoji>.svg` existe na pasta | ERRO |
| V15 | **Palavrões.** Nenhum campo de texto livre (títulos, descrição, `en`, `pt`, exemplos, distratores, pistas, frases) tem termo de `public.profanity_terms`. Usa **a mesma função do banco**: `public.contains_profanity(txt)` em lote, num único round-trip (`jsonb_array_elements_text … with ordinality`). Lista e normalização (`normalize_chat_text`) idênticas às do chat. Banco indisponível = exit 2 ("lista de palavrões indisponível"), nunca pula a regra | ERRO |
| V16 | **Coerência EN↔PT por segunda passada** (§8.3): todo item tem veredicto para o hash do seu conteúdo atual. `incoerente` = ERRO; `duvidoso` = AVISO; sem veredicto / desatualizado = ERRO (`--draft`: AVISO); entrada malformada = ERRO; id que não existe mais no pacote = AVISO | ERRO / AVISO |
| V17 | Higiene, em **todas** as strings do arquivo: nenhuma tem URL (`https?://`, `www.`), `@` (e-mail), sequência de ≥ 8 dígitos (espaços e hífens entre os dígitos não contam), o marcador `$bitenglish_pkg$` ou caracteres de controle/formatação (`\p{Cc}`, `\p{Cf}`). Nomes próprios só como prenomes genéricos fictícios em exemplos (ex.: "Ana", "Tom") — conferido na 2ª passada | ERRO |
| V18 | Nível do vocabulário: `cefr_estimate` da 2ª passada acima do `cefr` do nível gera aviso (só palavras com veredicto válido) | AVISO |
| V19 | Toda etapa tem layout de cruzadas válido (`validateLayout()`) com ≥ 5 palavras (§7.3) | ERRO |
| V20 | Toda etapa é compatível (§7, `min_apt` lido do banco, só jogos ativos) com **≥ 3 jogos** (ERRO); AVISO quando não é compatível com todos, listando `jogo apt/min_apt` | ERRO / AVISO |
| V21 | Só com `--db-parity`, depois do import: para cada etapa × jogo ativo, `apt`, `min_apt` e `compatible` do TypeScript = os de `public.stage_game_compat`, e as entries de `public.stage_crossword_entries` = o layout gerado | ERRO |

### 8.3 Segunda passada EN↔PT (determinística na CI, custo zero)
- Feita **no desenvolvimento**, pelo lead (O1-DA-02), num contexto separado da geração e com um prompt de revisão diferente.
  Não chama nenhuma API paga em runtime (ADR-007).
- Para cada palavra, confere: `pt` é tradução de `en` na classe gramatical indicada; `example_pt` traduz `example_en`; nenhum
  distrator é tradução válida ou sinônimo da resposta; a pista leva a `en`; estima o CEFR. Para cada frase, confere se `pt` traduz `en`.
- O resultado fica em `content/review/coherence.json`, ordenado por id (diff estável). Ids com namespace para palavra e frase não
  colidirem: `w:<word.key>` e `s:<sentence.key>`.

```json
{
  "s:l1-s01-x1": { "hash": "<sha256>", "verdict": "ok", "reason": "", "cefr_estimate": "A1" },
  "w:apple": { "hash": "<sha256>", "verdict": "ok", "reason": "", "cefr_estimate": "A1" }
}
```

- `hash` = SHA-256 do JSON canônico (chaves ordenadas recursivamente, sem espaços) do objeto palavra ou frase **como está no
  arquivo**. `verdict` ∈ `ok | duvidoso | incoerente`; `cefr_estimate` ∈ `A1 | A2 | B1 | B2`; `reason` texto livre (sem dado pessoal).
  O validador recalcula o hash: item alterado depois da revisão fica **sem veredicto**.
- CLI (`content/review.ts`): `pending [--stage <key>]` lista, em texto compacto por etapa, os itens sem veredicto para o hash atual
  (palavra: key, en, pt, classe, emoji como caractere, exemplos, distratores, pista; frase: key, en, pt, alvo); `set <arquivo.json>`
  mescla `{ "<id>": {"verdict","reason","cefr_estimate"} }` calculando o hash do conteúdo **atual** de cada item (recusa id
  inexistente ou entrada malformada sem gravar nada); `prune` remove ids que saíram do pacote.

### 8.4 Formato do relatório de validação
Saída no console (resumo legível: contagem por regra e os primeiros achados) e em `content/reports/validation.json`. Código de
saída: 0 = verde, 1 = há ERRO (ou regra não executada por `--no-db`), 2 = falha de execução (ex.: banco local indisponível).

```json
{
  "schema_version": "1.1.0",
  "package_sha256": "<hex>",
  "mode": "final",
  "generated_at": "2026-11-05T12:00:00Z",
  "status": "fail",
  "rules_not_executed": [],
  "totals": { "levels": 5, "stages": 60, "words": 600, "sentences": 300, "errors": 1, "warnings": 2 },
  "findings": [
    { "rule": "V09", "severity": "error", "file": "content/levels/l1.json",
      "pointer": "/stages/0/words/0/distractors_en/0", "key": "apple",
      "message": "distrator igual à resposta: \"apple\"" }
  ],
  "coverage": [
    { "level": "L1", "stage": "l1-s01", "words": 10, "sentences": 5, "emoji": 8,
      "apt": { "memory": 10, "word_search": 10, "hangman": 10, "scramble": 10, "match_pairs": 10, "quick_quiz": 10,
               "fill_blank": 10, "picture_word": 8, "crossword": 7, "sentence_order": 5, "true_false": 10, "type_translation": 10 },
      "crossword_words": 7,
      "compatible_games": ["memory", "word_search", "…"],
      "incompatible_games": [] }
  ]
}
```

- `status` ∈ `pass | fail | incomplete` (`incomplete` = sem erro, mas com regra não executada). `findings` em ordem estável
  (arquivo, nº da regra, ordem do documento); `pointer` é JSON Pointer do campo. `compatible_games`/`incompatible_games` = `null`
  com `--no-db`.
- `content/reports/coverage.md`: tabela etapa × jogo com `apt` e ✓/✗, total de etapas compatíveis por nível e por jogo, e total de
  itens aptos por jogo no pacote.

### 8.5 Implementação do V01 e do V14
- **V01 — validador estrito próprio** (`content/lib/schema.ts`), porque o repositório não tem Ajv e esta frente não adiciona
  dependências. Cobre o subconjunto usado pelo schema (`type`, `properties`, `required`, `additionalProperties: false`, `$ref` para
  `#/$defs/*`, `pattern` com flag `u`, `minLength`/`maxLength` em pontos de código, `minItems`/`maxItems`, `uniqueItems`, `enum`,
  `minimum`/`maximum`, `anyOf`, `items`; `title`/`description`/`examples`/`$schema`/`$id` ignoradas) e se comporta como o Ajv
  `strict`: palavra-chave desconhecida, `required` fora de `properties` (strictRequired), palavra-chave de tipo sem `type` no mesmo
  objeto (strictTypes) e `$ref` sem destino são erro de compilação (exit 2). Erros com JSON Pointer (`instancePath`, `keyword`,
  `params` no formato do Ajv). **Prova de equivalência** com `pnpm dlx ajv-cli@5.0.0 validate --spec=draft2020 --strict=true
  --all-errors`: mesmo veredicto e mesmo conjunto de erros (`instancePath` + `keyword` + `params`) nos casos da §12, no exemplo da
  §11 e nos arquivos de nível; mesmos erros de compilação nos schemas inválidos de teste (relatório da O1-DA-02.2). Mudou o
  `schema.json` para usar outra palavra-chave → amplie o `schema.ts` e refaça a prova.
- **V14** (`content/lib/twemoji.ts`): o nome está na forma canônica do Twemoji (hex minúsculo **sem zeros à esquerda** unido por `-`;
  `fe0f` removido quando a sequência não tem `200d`, como o `grabTheRightIcon` do Twemoji) e a sequência é emoji RGI segundo o
  Unicode do runtime (`/^\p{RGI_Emoji}$/v`), testando também a forma com `FE0F` reinserido quando o nome não o tem (ex.: `2764` →
  ❤️). Versão de referência: Twemoji 17 (`jdecked/twemoji`, `@twemoji/api` 17.0.3), que cobre todo emoji RGI do Node 24 (Unicode 17).
  Com `TWEMOJI_DIR`, confere também a existência de `<emoji>.svg` (fonte final dos arquivos: P4).

---

## 9. Licença e crédito (Twemoji)
- As imagens das palavras são arquivos **Twemoji**, cuja arte é licenciada sob **CC BY 4.0**. O código da biblioteca é MIT. A
  licença exige **atribuição**, **link para a licença** e a **indicação de modificações**.
- Texto de atribuição (PT-BR), obrigatório:
  > Imagens de emoji: Twemoji — © Twitter, Inc. e outros colaboradores — licenciadas sob CC BY 4.0
  > (https://creativecommons.org/licenses/by/4.0/). Fonte: https://github.com/jdecked/twemoji
- Se o design alterar os arquivos (ex.: pixelizar, recolorir), acrescentar: "Imagens modificadas (estilo pixel) pelo BitEnglish."
- Onde exibir: (1) página **Termos de uso**, seção "Créditos e licenças"; (2) **Perfil › Configurações › Sobre/Créditos**;
  (3) link "Créditos" no rodapé da landing. Fica a cargo do lead-frontend (pendência P5). Não é preciso crédito em cada jogo.
- **Conteúdo gerado por IA**: palavras, frases, distratores e pistas são texto original gerado no desenvolvimento. Não há
  transcrição de dicionários, livros ou letras de música (a 2ª passada sinaliza trechos longos reconhecíveis), nem dados
  pessoais (V17).

## 10. LGPD
- O pacote **não contém dado pessoal**. Classificação de todos os campos: **nenhum**. Ninguém real é citado. Exemplos usam
  prenomes genéricos fictícios, e a V17 bloqueia URL, e-mail e telefone.
- As tabelas de conteúdo também têm classificação "nenhum". O dado pessoal está nas tabelas que **referenciam** o conteúdo
  (`word_progress`, `game_sessions`, `content_reports`), e por isso o import **nunca apaga** palavras, frases ou etapas.
- O log do import e do validador não tem dado pessoal: guarda só chaves de conteúdo, contagens e hash.

---

## 11. Exemplo completo válido

Um nível com uma etapa de 10 palavras e 5 frases. Valida contra `content/schema.json` (ver relatório O0-DA-01.2). No pacote
final o nível teria 12 etapas, e o modo `--draft` aceita o arquivo assim.

```json
{
  "schema_version": "1.1.0",
  "level": {
    "code": "L1",
    "position": 1,
    "cefr": "A1",
    "title": "Primeiros passos",
    "description": "Palavras do dia a dia para começar do zero."
  },
  "stages": [
    {
      "key": "l1-s01",
      "position": 1,
      "title": "Comida e bebida",
      "words": [
        {
          "key": "apple",
          "en": "apple",
          "pt": "maçã",
          "part_of_speech": "noun",
          "emoji": "1f34e",
          "example_en": "This apple is sweet.",
          "example_pt": "Esta maçã é doce.",
          "distractors_en": ["orange", "grape", "pear"],
          "distractors_pt": ["laranja", "uva", "pera"],
          "crossword_clue": "A red or green fruit"
        },
        {
          "key": "bread",
          "en": "bread",
          "pt": "pão",
          "part_of_speech": "noun",
          "emoji": "1f35e",
          "example_en": "I buy bread every morning.",
          "example_pt": "Eu compro pão toda manhã.",
          "distractors_en": ["cake", "butter", "flour"],
          "distractors_pt": ["bolo", "manteiga", "farinha"],
          "crossword_clue": "Food made from flour and baked"
        },
        {
          "key": "water",
          "en": "water",
          "pt": "água",
          "part_of_speech": "noun",
          "emoji": "1f4a7",
          "example_en": "Can I have some water, please?",
          "example_pt": "Posso tomar um pouco de água, por favor?",
          "distractors_en": ["juice", "soda", "tea"],
          "distractors_pt": ["suco", "refrigerante", "chá"],
          "crossword_clue": "A clear drink with no color"
        },
        {
          "key": "milk",
          "en": "milk",
          "pt": "leite",
          "part_of_speech": "noun",
          "emoji": "1f95b",
          "example_en": "The baby drinks milk.",
          "example_pt": "O bebê bebe leite.",
          "distractors_en": ["cream", "honey", "yogurt"],
          "distractors_pt": ["creme", "mel", "iogurte"],
          "crossword_clue": "A white drink from a cow"
        },
        {
          "key": "egg",
          "en": "egg",
          "pt": "ovo",
          "part_of_speech": "noun",
          "emoji": "1f95a",
          "example_en": "She eats an egg for breakfast.",
          "example_pt": "Ela come um ovo no café da manhã.",
          "distractors_en": ["meat", "fish", "bean"],
          "distractors_pt": ["carne", "peixe", "feijão"],
          "crossword_clue": "A hen lays one a day"
        },
        {
          "key": "cheese",
          "en": "cheese",
          "pt": "queijo",
          "part_of_speech": "noun",
          "emoji": "1f9c0",
          "example_en": "We put cheese on the pizza.",
          "example_pt": "Nós colocamos queijo na pizza.",
          "distractors_en": ["ham", "salt", "sugar"],
          "distractors_pt": ["presunto", "sal", "açúcar"],
          "crossword_clue": "Yellow food made from milk, good on pizza"
        },
        {
          "key": "coffee",
          "en": "coffee",
          "pt": "café",
          "part_of_speech": "noun",
          "emoji": "2615",
          "example_en": "My coffee is very hot.",
          "example_pt": "Meu café está muito quente.",
          "distractors_en": ["wine", "beer", "cocoa"],
          "distractors_pt": ["vinho", "cerveja", "cacau"],
          "crossword_clue": "A dark hot drink that keeps you awake"
        },
        {
          "key": "eat",
          "en": "eat",
          "pt": "comer",
          "part_of_speech": "verb",
          "emoji": null,
          "example_en": "I eat rice and beans at lunch.",
          "example_pt": "Eu como arroz e feijão no almoço.",
          "distractors_en": ["cook", "drink", "sleep"],
          "distractors_pt": ["cozinhar", "beber", "dormir"],
          "crossword_clue": "Put food in your mouth and swallow"
        },
        {
          "key": "drink",
          "en": "drink",
          "pt": "beber",
          "part_of_speech": "verb",
          "emoji": "1f964",
          "example_en": "Children drink a lot of juice.",
          "example_pt": "As crianças bebem muito suco.",
          "distractors_en": ["eat", "wash", "pour"],
          "distractors_pt": ["comer", "lavar", "servir"],
          "crossword_clue": "What you do with a glass of juice"
        },
        {
          "key": "hungry",
          "en": "hungry",
          "pt": "com fome",
          "part_of_speech": "adjective",
          "emoji": null,
          "example_en": "Are you hungry now?",
          "example_pt": "Você está com fome agora?",
          "distractors_en": ["thirsty", "tired", "full"],
          "distractors_pt": ["com sede", "cansado", "satisfeito"],
          "crossword_clue": "How you feel when your stomach growls"
        }
      ],
      "sentences": [
        {
          "key": "l1-s01-x1",
          "position": 1,
          "en": "I eat an apple every day.",
          "pt": "Eu como uma maçã todo dia.",
          "target_word_key": "apple"
        },
        {
          "key": "l1-s01-x2",
          "position": 2,
          "en": "She drinks water after class.",
          "pt": "Ela bebe água depois da aula.",
          "target_word_key": "water"
        },
        {
          "key": "l1-s01-x3",
          "position": 3,
          "en": "We have bread and cheese.",
          "pt": "Nós temos pão e queijo.",
          "target_word_key": "cheese"
        },
        {
          "key": "l1-s01-x4",
          "position": 4,
          "en": "The milk is in the fridge.",
          "pt": "O leite está na geladeira.",
          "target_word_key": "milk"
        },
        {
          "key": "l1-s01-x5",
          "position": 5,
          "en": "Lunch is ready.",
          "pt": "O almoço está pronto.",
          "target_word_key": null
        }
      ]
    }
  ]
}
```

## 12. Exemplos inválidos de referência

Todos rejeitados pelo schema (V01: validador estrito, equivalente ao Ajv 2020 `strict` — §8.5; casos cobertos por
`content/lib/schema.test.ts`). Os quatro últimos **passam** no schema e têm que ser barrados pelo validador (`content/lib/validator.test.ts`):

| Caso | Alteração sobre o exemplo da §11 | Rejeitado por |
|---|---|---|
| Campo extra | `words[0].image_url` | `additionalProperties` |
| 2 distratores | `distractors_en: ["orange","grape"]` | `minItems` |
| Emoji em formato errado | `"U+1F34E"`, `"1F34E"` | `pattern` |
| `part_of_speech` desconhecido | `"article"` | `enum` |
| 9 palavras / 6 frases | — | `minItems` / `maxItems` |
| Distratores repetidos | `["laranja","laranja","pera"]` | `uniqueItems` |
| CEFR fora da lista | `"C1"` | `enum` |
| Chave de etapa | `"l1-s1"` | `pattern` |
| Espaço no fim, apóstrofo tipográfico, quebra de linha | `"apple "`, `It’s`, `"…\n…"` | `pattern` |
| Campo obrigatório ausente | sem `crossword_clue` | `required` |
| `target_word_key` não slug | `"Apple Pie"` | `pattern` |
| Major não suportada | `"schema_version": "2.0.0"` | `pattern` |
| Campo extra na raiz | `generated_by` | `additionalProperties` |
| Pista curta | `"Ok"` | `minLength` |
| *Validador*: distrator = resposta | `distractors_en: ["apple", …]` | V09 |
| *Validador*: `target_word_key` de outra etapa | `"banana"` | V11 |
| *Validador*: palavra duplicada | duas `apple` | V06/V07 |
| *Validador*: posição de frase repetida | duas `position: 1` | V08 |

## 13. Pendências deste contrato

| ID | Pendência | Dono sugerido |
|---|---|---|
| P1 | Registrar as execuções de import, para detectar edição do admin entre imports (§6.6). Opção mínima: tabela `content_import_runs(id, package_sha256, schema_version, imported_at)`. Sem ela, vale a regra de processo da §6.6 | lead-dados (dados-modelagem) |
| P2 | ~~Ordem dos seeds~~ **resolvido (O1-DA-02.1)**: `sql_paths = ["./seed/content.sql", "./seed.sql"]` e conteúdo de exemplo removido do `seed.sql` | — |
| P3 | ~~Lado da grade~~ **resolvido (O0-DA-02)**: G = 7 (design), regra `3..7` letras em `word_search`/`crossword`. A meta de ≥ 6 aptas por etapa fica mais difícil no B1: o gerador da O1-DA-02 escolhe vocabulário curto o bastante ou a etapa ganha palavras aptas | O1-DA-02 |
| P4 | Fonte e versão dos SVG Twemoji (self-host em `public/`, recomendado pela CSP `'self'`) para a regra V14 (com a pasta definida, rodar o validador com `TWEMOJI_DIR`) | lead-frontend / lead-design |
| P5 | Exibir o crédito do Twemoji (§9) nos três lugares | lead-frontend |
| P6 | ~~Slug × código~~ **resolvido (D-A13)**: código = slug com `_`, exceto `scramble` ↔ `word-scramble`; mapa único em `docs/design/ux/jogos/README.md` | — |
| P7 | ~~Layout pré-gerado das cruzadas~~ **resolvido (O1-DA-02)**: gerado por `content/lib/crossword.ts` (§7.3), validado na V19, gravado pelo importador em `public.stage_crossword_entries` (§6) e servido por `get_stage_content.crossword` (§7.2) | — |
| P8 | ~~Compatibilidade etapa × jogo no servidor~~ **resolvido (O1-DA-02)**: `game_types.min_apt` + `public.stage_game_compat` calculam no banco com as regras da §7.1; `get_stage_content` (`compatible_games`, `suggested_games`, `game_types[].apt/min_apt/compatible`) e `get_study_path` (`compatible_games`); paridade com o TS conferida pela V21 | — |
