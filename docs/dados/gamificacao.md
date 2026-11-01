# Regras de gamificação — BitEnglish (fonte autoritativa: banco)

| Versão | Data | Autor | Implementação |
|---|---|---|---|
| 1.2 | 2026-11-01 | lead-dados (O0-DA-02, D-A5/D-A6/D-A13) | `supabase/migrations/20261029120000_foundation.sql` (helpers puros), `20261029120600_functions_game.sql` (RPCs) |

## Changelog
- 1.2 — D-A13: `game_types.review_min_items` (Quiz relâmpago na revisão com 1..4 palavras; Ligar pares ≥ 4); `fill_blank` e `true_false` passam a usar as **palavras** da etapa (`uses_sentences` só em `sentence_order`); `fill_blank.min_items` 4 → 3; limites conferidos com a tabela de restrições do design (§3.2). D-A5: `ACCOUNT_BANNED` vem logo depois de `AUTH_REQUIRED` (antes de qualquer validação); suspensão não afeta o jogo. D-A6: contagem `wrong` = vidas perdidas confirmada pelo techlead. Casos G-30 (refeito), G-35..G-38.
- 1.1 — `items` ≤ material publicado da etapa e palavras distintas ≤ `items` (SR-DA-24 parcial); teto diário configurável só em 100..2000; cota diária do tutor de IA (`ai_daily_limit`); casos G-29..G-34 e M-01..M-03.
- 1.0 — regras iniciais (PLANO §19, briefing O0-DA-01.1 D8) + casos de teste numerados para a suíte pgTAP.

> Toda regra abaixo é calculada **no banco** (RPCs `SECURITY DEFINER`). O cliente nunca envia XP, horário ou dia; envia só contagens e resultados por palavra, que são validados.
> Erros e estados: `docs/dados/erros.md`. Modelo: `docs/dados/modelo.md`.

## 1. Constantes (tabela `settings`, linha única `id = 1`)

| Constante | Coluna | Padrão | Faixa aceita por `admin_update_settings` |
|---|---|---|---|
| XP base por jogo concluído | `xp_game_base` | 10 | 0..100 |
| XP por acerto | `xp_per_correct` | 1 | 0..10 |
| Teto de XP por jogo (antes do bônus) | `xp_game_cap` | 20 | 1..150 |
| Bônus de partida perfeita | `xp_perfect_bonus` | 5 | 0..50 |
| Teto diário de XP | `xp_daily_cap` | 600 | 100..2000 |
| Meta diária padrão (minutos) | `default_daily_goal_minutes` | 10 | 5, 10, 15 |
| Temporada | `season_name`, `season_start`, `season_end` | "Temporada 1", 2026-10-01..2026-12-31 | `season_end > season_start` |
| Cota diária do tutor de IA (por aluno) | `ai_daily_limit` | 20 | 1..200 |

Todas as colunas de `settings` são públicas por desenho (todo autenticado lê; nenhum segredo).

Constantes fixas no código (mudar = migration): 5 vidas por partida; sessão expira em 60 min; `active_seconds` soma no máximo 900 s por partida; etapa = 3 tipos de jogo distintos; intervalos Leitner 1, 2, 4, 7, 15 dias; palavra aprendida = caixa ≥ 3; fast-talker = 50 mensagens; 30 partidas iniciadas por hora.

## 2. Dia do produto
- **Todo "dia"** (sequência, `daily_stats`, meta, teto diário, ranking por período, limite diário do chat e das denúncias, conquistas de horário) é o dia civil de **`America/Sao_Paulo`**: `public.app_today() = (now() at time zone 'America/Sao_Paulo')::date`.
- `profiles.timezone` é guardado mas **não é usado no MVP** (evita fraude de fuso e mantém o ranking justo).
- Semana do ranking: segunda 00:00 a domingo 23:59:59 (Brasília) — `date_trunc('week', …)`.

## 3. Partida: abertura e validação

### 3.1 `start_game_session(p_stage_id, p_game_type, p_mode = 'stage')`
Ordem: `AUTH_REQUIRED` → `ACCOUNT_BANNED` (D-A5; a suspensão de chat **não** impede jogar) → `INVALID_ARGUMENT` (modo nulo) → `SESSION_RATE_LIMITED` (≥ 30 partidas iniciadas na última hora) → `GAME_TYPE_INVALID` (inexistente/inativo) →
- modo `review`: `p_stage_id` deve ser nulo (`INVALID_ARGUMENT`) e o jogo deve ter `review_allowed` (só `quick_quiz`, `match_pairs`; senão `GAME_TYPE_INVALID`);
- modos `stage`/`free`: `p_stage_id` obrigatório (`INVALID_ARGUMENT`), etapa e nível publicados (`STAGE_NOT_AVAILABLE`) e etapa desbloqueada (`STAGE_LOCKED`).

Efeito: as outras partidas `started` do aluno viram `expired` / `SUPERSEDED` (uma partida aberta por vez); grava `started_at = now()` do servidor. Retorna `{session_id, started_at}`.

**Desbloqueio** — ordem global das etapas publicadas: `levels.position`, depois `stages.position` (só níveis e etapas publicados). Uma etapa está desbloqueada se: é a 1ª dessa ordem, **ou** o aluno já a concluiu, **ou** a etapa imediatamente anterior na ordem está concluída.

### 3.2 Limites por jogo (`game_types`) — tempo mínimo antifraude
Duração mínima = `greatest(min_seconds, min_seconds_per_item × items)`, medida por `now() − started_at` no servidor.

| `code` (slug do design) | Nome | itens (min..max) | revisão: piso | `min_seconds` | s/item | material | Partida no design (`docs/design/ux/jogos/README.md`) |
|---|---|---|---|---|---|---|---|
| `memory` (`memory`) | Jogo da memória | 4..10 | — | 10 | 2,00 | palavras | 6 pares |
| `word_search` (`word-search`) | Caça-palavras | 4..10 | — | 15 | 2,50 | palavras | 6 palavras (mín. 4), grade 7 × 7 |
| `hangman` (`hangman`) | Forca | 3..10 | — | 10 | 2,00 | palavras | 6 palavras (mín. 4) |
| `scramble` (`word-scramble`) | Palavra embaralhada | 4..10 | — | 10 | 1,50 | palavras | 6 palavras (mín. 4) |
| `match_pairs` (`match-pairs`) | Ligar pares | 4..20 | **4** | 8 | 1,00 | palavras | 10 (2 rodadas de 5); revisão ≥ 4 vencidas |
| `quick_quiz` (`quick-quiz`) | Quiz relâmpago | 5..20 | **1** | 8 | 1,00 | palavras | 10 perguntas; revisão 1–10 vencidas |
| `fill_blank` (`fill-blank`) | Complete a frase | **3**..10 | — | 10 | 1,50 | **palavras** (`example_en`) | 5 frases (mín. 3 palavras aptas) |
| `picture_word` (`picture-word`) | Imagem → palavra | 4..10 | — | 8 | 1,00 | palavras | 6 imagens (mín. 4) |
| `crossword` (`crossword`) | Palavras cruzadas | 4..10 | — | 20 | 3,00 | palavras | 5–7 palavras, layout ≤ 7 × 7 |
| `sentence_order` (`sentence-order`) | Ordene a frase | 3..5 | — | 10 | 2,50 | **frases** | 4 frases (mín. 3) |
| `true_false` (`true-false`) | Verdadeiro ou falso | 5..15 | — | 8 | 0,80 | **palavras** (`en`/`pt`) | 10 afirmações (mín. 4 palavras) |
| `type_translation` (`type-translation`) | Digite a tradução | 4..10 | — | 10 | 2,00 | palavras | 6 palavras (mín. 4) |

- **Conferência com o design (D-A13)**: toda partida da tabela de restrições cabe em `[min_items, max_items]` (teste `72_onda0_decisoes`). Ajustes desta versão: `fill_blank` 3..10 (o design aceita 3 palavras aptas), `fill_blank` e `true_false` medem o material pelas **palavras** (antes pelas frases: 10 afirmações numa etapa com 5 frases eram rejeitadas), e o piso da revisão (`review_min_items`) separado do piso da etapa.
- **Slug × código**: o código é o slug com `_` no lugar de `-`, com a exceção mantida `scramble` ↔ `word-scramble` (D-A13).
- "Mín. para sortear" (aptidão da etapa a um jogo) é regra de conteúdo, não do antifraude: ver `docs/dados/conteudo.md` §7.

Valores calibráveis por UPDATE do admin em `game_types` (auditado; CHECK: `review_min_items` preenchido se e só se `review_allowed`). Ex.: memória com 10 pares → mínimo 20 s; quiz com 10 perguntas → 10 s; cruzadas com 6 palavras → 20 s.

### 3.3 `complete_game_session(p_session_id, p_correct, p_wrong, p_items, p_word_results)`
1. `AUTH_REQUIRED`; conta banida → `ACCOUNT_BANNED` (D-A5); trava a sessão (`select … for update`); não é do usuário → `SESSION_NOT_FOUND`; `status ≠ started` → `SESSION_ALREADY_CLOSED`.
2. Validações que **gravam** `status = 'rejected'` + `reject_reason` e retornam `{status:'rejected', reason, xp_awarded:0}` (sem raise), nesta ordem:
   1. `now() − started_at > 60 min` → `SESSION_EXPIRED`;
   2. contagens → `INVALID_COUNTS` se qualquer uma: nula; `items ∉ [piso, max_items]` (piso = `review_min_items` no modo `review`, senão `min_items`); `correct ∉ [0, items]`; `wrong ∉ [0, 5]`; `wrong < 5` **e** `correct + wrong < items`; nos modos `stage`/`free`, `items` maior que o **material publicado da etapa** (nº de frases publicadas se o jogo `uses_sentences` — só `sentence_order`; senão nº de palavras publicadas em `stage_words`);
   3. duração `< greatest(min_seconds, min_seconds_per_item × items)` → `TOO_FAST`;
   4. `p_word_results` (nulo = `[]`) não é array de no máx. 50 objetos exatamente `{word_id: uuid em string, correct: boolean}`, **ou** tem mais `word_id` **distintos** que `items`, **ou** contém palavra fora de `stage_words` da etapa da sessão (modos `stage`/`free`) / fora do `word_progress` do aluno (modo `review`) → `INVALID_WORD_RESULTS`.
3. **Duplicatas em `p_word_results`** são aceitas e agregadas (`bool_and`: qualquer erro na partida = errou). Isso **não infla** progresso: cada palavra conta uma única vez por partida; a caixa Leitner só sobe quando a palavra está vencida (repetir não acelera); palavras distintas ≤ `items` ≤ material da etapa; "aprendida" depende da caixa ≥ 3, que exige revisões espaçadas em dias diferentes.
4. **Semântica das contagens** (desvio do briefing original, **aceito pelo techlead em D-A6**): `items` = itens da partida; `correct` = itens resolvidos corretamente; `wrong` = erros = **vidas perdidas** (0..5). Num jogo da memória/caça-palavras o aluno pode errar várias vezes o mesmo item, então **não** se exige `correct + wrong ≤ items`; exige-se `correct ≤ items`, `wrong ≤ 5` e, se não falhou, `correct + wrong ≥ items` (todo item foi resolvido ou custou ao menos um erro).
5. `wrong = 5` → `status = 'failed'`: 0 XP; **conta** Leitner e `active_seconds`; **não** conta sequência nem etapa; `daily_stats.games_failed += 1`.
6. Senão `status = 'completed'`; `perfect = (wrong = 0 and correct = items)`.

## 4. XP
- `xp_partida = calc_game_xp(correct, items, wrong, base, per_correct, cap, bonus)` = `0` se `wrong ≥ 5`; senão `least(base + per_correct × correct, cap) + (perfect ? bonus : 0)`. Com os padrões: máx. **25** por partida.
- `xp_awarded = greatest(least(xp_partida, xp_daily_cap − xp_de_hoje), 0)` — nunca negativo; `xp_de_hoje` = `daily_stats.xp` do aluno no dia de Brasília (linha travada `for update`).
- Atualiza `daily_stats` (`xp`, `active_seconds += least(duração, 900)` com teto 86.400, `games_completed`/`games_failed`/`perfect_games`), `user_stats` (`xp_total`, `games_completed`, `perfect_games`) e grava `game_sessions.xp_awarded`, `local_day`.
- **Combo** é só visual no cliente: não altera XP.

## 5. Níveis
- XP total para **alcançar** o nível L: `xp_for_level(L) = 50 × (L − 1) × L` → L1 = 0, L2 = 100, L3 = 300, L4 = 600, L5 = 1.000, L6 = 1.500, L10 = 4.500.
- `level_for_xp(xp)` = maior L com `xp_for_level(L) ≤ xp` (XP negativo/nulo → 1).
- `level_up = level_for_xp(xp_total_depois) > level_for_xp(xp_total_antes)`.

## 6. Sequência (streak) e protetores
`streak_next(current, longest, last_active_date, freezes, today)` — aplicada no **1º jogo concluído** (não falhado) do dia D:
- `last = D` → nada muda (`extended = false`);
- `last` nulo ou `current = 0` → `current = 1`;
- `last = D − 1` → `current + 1`;
- lacuna de `g = D − last − 1` dias perdidos e `freezes ≥ g` → consome `g` protetores (`freezes_used = g`) e `current + 1`;
- senão → `current = 1` (os protetores **não** são consumidos nem zerados);
- depois de contar o dia, se `current` é múltiplo de 7 → `freezes = least(freezes + 1, 2)`;
- `longest = greatest(longest, current)`; `extended = true` sempre que o dia foi contado agora.

**Sequência exibida** (`streak_display`, home e partida falhada): se jogou hoje ou ontem → `current`; se a lacuna até ontem (`D − last − 1`) é ≤ `freezes` → `current` (em risco); senão → 0.
`get_home_summary().streak`: `current` (exibida), `longest`, `freezes`, `played_today`, `at_risk = current > 0 e não jogou hoje`.

## 7. Meta diária
`minutes_today = floor(daily_stats.active_seconds / 60)`; `reached = minutes_today ≥ profiles.daily_goal_minutes` (5, 10 ou 15). Partidas falhadas também somam minutos.

## 8. Revisão espaçada (Leitner)
Caixas 1..5, intervalos **1, 2, 4, 7, 15** dias (`leitner_interval_days`). Resultado **agregado por palavra** na partida: qualquer `correct:false` para a palavra = errou.
| Situação | Caixa nova | Próxima revisão |
|---|---|---|
| palavra nova (sem `word_progress`), acertou ou errou | 1 | D + 1 |
| existente, errou | 1 | D + 1 |
| existente, acertou e estava vencida (`next_review_date ≤ D`) | `least(caixa + 1, 5)` | D + intervalo(nova caixa) |
| existente, acertou sem estar vencida | mantém | mantém |

`times_correct`/`times_wrong` somam 1 por palavra por partida; `last_seen_at = now()`. "Aprendida" = caixa ≥ 3: `learned_at` é gravado na **1ª vez** (nunca apagado); `user_stats.words_learned = count(word_progress com learned_at não nulo)`.
`due_reviews(p_limit 1..50)`: palavras do aluno com `next_review_date ≤ D` e `words.published`, ordem `next_review_date, box, word_id`.

## 9. Etapa
Só partidas **concluídas** em modo `stage` contam: `stage_progress.game_types_completed` recebe o `game_type` (conjunto ordenado, sem repetição). Etapa concluída quando há **3 tipos distintos** → `completed_at` (uma vez); `just_completed = true` nessa partida; `user_stats.stages_completed += 1`. Modo `free` dá XP/sequência/Leitner mas não conta etapa.
Resposta de `complete_game_session` (status completed/failed):
```json
{"status":"completed","xp_awarded":25,"xp_today":25,"daily_cap_reached":false,"xp_total":25,"level":1,"level_up":false,
 "streak":{"current":1,"longest":1,"freezes":0,"extended":true,"freezes_used":0},
 "daily_goal":{"minutes_today":2,"goal_minutes":10,"reached":false},
 "stage":{"stage_id":"…","games_completed":1,"game_types_completed":["memory"],"completed":false,"just_completed":false,"next_stage_id":"…"},
 "words_learned":0,"new_achievements":[{"code":"perfect-round","title_pt":"Rodada perfeita"}]}
```
`stage` é `null` no modo `review`.

## 10. Conquistas (concedidas uma vez — PK `(user_id, achievement_code)`)
| Código | Regra | Onde é avaliada |
|---|---|---|
| `first-lesson` | `user_stats.stages_completed ≥ 1` | `complete_game_session` |
| `streak-7-days` / `streak-30-days` | `current ≥ 7` / `≥ 30` após contar o dia (partida concluída) | `complete_game_session` |
| `words-100` / `words-500` | `words_learned ≥ 100` / `≥ 500` | `complete_game_session` (também em falha) |
| `perfect-round` | partida perfeita | `complete_game_session` |
| `early-bird` | partida **concluída** com `now()` entre 05:00:00 e 07:59:59 (Brasília) | `complete_game_session` |
| `night-owl-mode` | partida **concluída** entre 22:00:00 e 01:59:59 (Brasília) | `complete_game_session` |
| `fast-talker` | `user_stats.messages_sent ≥ 50` | trigger `AFTER INSERT` em `messages` |
| `class-champion` | turma(s) em 1º no ranking **soma** da semana anterior (seg..dom, Brasília), com XP > 0 (membros atuais sem ban); concedida aos membros atuais que ganharam XP > 0 naquela semana; `context = {week_start, week_end, class_id}` | `award_weekly_class_champions()` — pg_cron segunda 03:05 UTC |

Conquistas novas voltam em `new_achievements` com `{code, title_pt}`.

## 11. Ranking (`get_ranking`)
- Escopos `people` | `classes`; períodos `week` | `month` | `season` (`app_period_bounds`); modo `sum` | `avg` (**avg só para turmas** = soma ÷ membros atuais sem ban, arredondado).
- XP do período = soma de `daily_stats.xp` nos dias do período. XP da turma = XP dos **membros atuais**.
- Exclui banidos. Só entra quem tem XP > 0. Empates compartilham `rank` (`rank()`); ordem estável por XP e id/nome.
- Devolve top `p_limit` (1..100, padrão 50) **mais** a linha do chamador (`is_me`) mesmo fora do top; se o chamador não tem XP no período, vem com `rank = null` e `xp = 0`. `p_my_class_only` filtra pessoas da própria turma (ignorado em `classes`). Nunca devolve `invite_code`.

## 12. Casos de teste numerados (entrada → saída esperada)
Datas de referência: hoje D = 2026-10-29 (Brasília). Constantes padrão de `settings`. "Sessão de N s" = `started_at = now() − N s` antes de `complete_game_session`.

### 12.1 XP e validação de partida
| # | Entrada | Saída esperada |
|---|---|---|
| G-01 | memory, sessão 120 s, `correct 8, wrong 2, items 10`, XP de hoje 0 | `completed`, `xp_awarded 18`, `perfect false` |
| G-02 | memory, 120 s, `10, 0, 10` | `completed`, `xp_awarded 25`, conquista `perfect-round` |
| G-03 | quick_quiz, 120 s, `15, 1, 15` | `xp_awarded 20` (cap 20, sem bônus) |
| G-04 | quick_quiz, 120 s, `20, 0, 20` | `xp_awarded 25` |
| G-05 | `4, 0, 4` (hangman, 60 s) | `xp_awarded 19` (10 + 4 + 5) |
| G-06 | XP de hoje 590, partida que valeria 25 | `xp_awarded 10`, `xp_today 600`, `daily_cap_reached true` |
| G-07 | XP de hoje 600, partida válida | `completed`, `xp_awarded 0`; sequência e etapa **contam** |
| G-08 | `3, 5, 10` (crossword, 180 s) | `failed`, `xp_awarded 0`, `streak.extended false`, `games_failed +1`, Leitner aplicado |
| G-09 | quick_quiz `items 10` encerrado com 9 s | `rejected` / `TOO_FAST` (mínimo = max(8, 1×10) = 10 s) |
| G-10 | quick_quiz `items 10` encerrado com ≥ 10 s | aceito |
| G-11 | crossword `items 6` com 19 s | `TOO_FAST` (mínimo = max(20, 18) = 20 s) |
| G-12 | `correct 11, items 10` | `rejected` / `INVALID_COUNTS` (contagens não gravadas) |
| G-13 | memory `items 3` (mín. 4) | `INVALID_COUNTS` |
| G-14 | `wrong 6` | `INVALID_COUNTS` |
| G-15 | `0, 4, 10` (não falhou e 0 + 4 < 10) | `INVALID_COUNTS` |
| G-16 | `0, 5, 10` | `failed` (válido) |
| G-17 | `8, 7, 10` | `INVALID_COUNTS` (wrong > 5) |
| G-18 | sessão de 61 min | `rejected` / `SESSION_EXPIRED` |
| G-19 | `p_word_results` com palavra de outra etapa | `INVALID_WORD_RESULTS` |
| G-20 | `p_word_results` com 51 itens, ou objeto com chave extra, ou `word_id` não-uuid, ou não-array | `INVALID_WORD_RESULTS` |
| G-21 | modo review com palavra que não está no `word_progress` do aluno | `INVALID_WORD_RESULTS` |
| G-22 | completar de novo a mesma sessão | erro `SESSION_ALREADY_CLOSED`; XP inalterado |
| G-23 | completar sessão de outro aluno / id inexistente | erro `SESSION_NOT_FOUND` |
| G-24 | abrir 2ª partida com a 1ª ainda `started` | 1ª vira `expired`/`SUPERSEDED`; completá-la → `SESSION_ALREADY_CLOSED` |
| G-25 | 31ª partida iniciada em 1 hora | erro `SESSION_RATE_LIMITED` |
| G-26 | `start_game_session(null, 'memory', 'review')` | `GAME_TYPE_INVALID` |
| G-27 | `start_game_session(<etapa>, 'quick_quiz', 'review')` | `INVALID_ARGUMENT` |
| G-28 | aluno banido inicia ou completa partida | `ACCOUNT_BANNED` |
| G-29 | quick_quiz `items 11` numa etapa com 10 palavras publicadas | `INVALID_COUNTS` |
| G-30 | sentence_order (`uses_sentences`) `items 4` numa etapa com 3 frases publicadas | `INVALID_COUNTS`; `items 3` aceito |
| G-31 | memory `items 5` com 10 `word_id` distintos | `INVALID_WORD_RESULTS` |
| G-32 | memory `4, 1, 4` com 5 resultados (4 palavras distintas, a 1ª repetida com `correct:false`) | `completed`, `xp_awarded 14`; a palavra repetida conta como erro (caixa 1, `times_wrong 1`) |
| G-33 | despublicar 1 palavra da etapa e enviar `items 10` | `INVALID_COUNTS` (material = 9) |
| G-34 | `admin_update_settings({"xp_daily_cap": 50})` / `2500` | `SETTINGS_INVALID`; `1500` aceito |
| G-35 | fill_blank `items 6` numa etapa com 3 frases publicadas e 10 palavras | `completed` (material = palavras) |
| G-36 | true_false `items 10` numa etapa com 10 palavras | `completed` |
| G-37 | revisão quick_quiz com `items 1` e com `items 4`; quick_quiz na etapa com `items 4` | `completed`, `completed`; `INVALID_COUNTS` (piso da etapa = 5) |
| G-38 | revisão match_pairs com `items 3` / `items 4` | `INVALID_COUNTS` / `completed` |

### 12.2 Sequência (`streak_next(current, longest, last, freezes, D)`)
| # | Entrada | Saída `(current, longest, freezes, extended, freezes_used)` |
|---|---|---|
| S-01 | `(0, 0, null, 0)` | `(1, 1, 0, true, 0)` |
| S-02 | mesmo dia `(3, 5, D, 1)` | `(3, 5, 1, false, 0)` |
| S-03 | ontem `(3, 5, D−1, 0)` | `(4, 5, 0, true, 0)` |
| S-04 | lacuna 1 coberta `(4, 4, D−2, 1)` | `(5, 5, 0, true, 1)` |
| S-05 | lacuna 2 coberta `(4, 4, D−3, 2)` | `(5, 5, 0, true, 2)` |
| S-06 | lacuna 2 não coberta `(4, 9, D−3, 1)` | `(1, 9, 1, true, 0)` |
| S-07 | ganho no 7º dia `(6, 6, D−1, 0)` | `(7, 7, 1, true, 0)` |
| S-08 | máximo 2 `(13, 13, D−1, 2)` | `(14, 14, 2, true, 0)` |
| S-09 | lacuna coberta que chega a 7 `(6, 6, D−2, 1)` | `(7, 7, 1, true, 1)` |
| S-10 | partida falhada | `streaks` inalterado |
| S-11 | exibida: jogou ontem `(5, D−1, 0)` | 5 |
| S-12 | exibida: anteontem sem protetor `(5, D−2, 0)` | 0 |
| S-13 | exibida: anteontem com 1 protetor `(5, D−2, 1)` | 5 |

### 12.3 Leitner
| # | Entrada | Saída |
|---|---|---|
| L-01 | palavra nova, acertou | caixa 1, revisão D+1, `times_correct 1` |
| L-02 | palavra nova, errou | caixa 1, revisão D+1, `times_wrong 1` |
| L-03 | caixa 2, revisão ≤ D, acertou | caixa 3, revisão D+4, `learned_at` gravado, `words_learned +1` |
| L-04 | caixa 2, revisão D+1 (não vencida), acertou | caixa 2, revisão D+1 (inalterados) |
| L-05 | caixa 4 (com `learned_at`), errou | caixa 1, revisão D+1, `learned_at` mantido |
| L-06 | caixa 5, vencida, acertou | caixa 5, revisão D+15 |
| L-07 | mesma palavra 2× na partida, uma `correct:false` | tratada como erro (L-02/L-05) |
| L-08 | partida falhada com resultados | Leitner aplicado normalmente |
| L-09 | `due_reviews(0)` / `due_reviews(51)` | `INVALID_ARGUMENT` |

### 12.4 Etapa e desbloqueio
| # | Entrada | Saída |
|---|---|---|
| E-01 | concluir memory, scramble, word_search na etapa 1 (modo stage) | 3ª partida: `stage.completed true`, `just_completed true`, conquista `first-lesson`, `stages_completed 1`, `next_stage_id` = etapa 2 |
| E-02 | concluir memory 2× | `games_completed 1` |
| E-03 | concluir em modo `free` | `stage_progress` inalterado |
| E-04 | partida falhada em modo stage | `stage_progress` inalterado |
| E-05 | aluno novo inicia etapa 2 do nível 1 | `STAGE_LOCKED` |
| E-06 | aluno novo inicia etapa 1 do nível 1 | ok |
| E-07 | etapa não publicada (ou de nível não publicado) | `STAGE_NOT_AVAILABLE` |

### 12.5 Conquistas de horário (`time_window_achievement`, horário de Brasília)
| # | Horário | Saída |
|---|---|---|
| H-01 | 04:59:59 | null |
| H-02 | 05:00:00 | `early-bird` |
| H-03 | 07:59:59 | `early-bird` |
| H-04 | 08:00:00 | null |
| H-05 | 21:59:59 | null |
| H-06 | 22:00:00 | `night-owl-mode` |
| H-07 | 00:00:00 | `night-owl-mode` |
| H-08 | 01:59:59 | `night-owl-mode` |
| H-09 | 02:00:00 | null |

### 12.6 Níveis
| # | `level_for_xp` | Saída | # | `xp_for_level` | Saída |
|---|---|---|---|---|---|
| N-01 | 0 | 1 | N-07 | 1 | 0 |
| N-02 | 99 | 1 | N-08 | 2 | 100 |
| N-03 | 100 | 2 | N-09 | 3 | 300 |
| N-04 | 300 | 3 | N-10 | 4 | 600 |
| N-05 | 600 | 4 | N-11 | 5 | 1000 |
| N-06 | 1000 | 5 | N-12 | 10 | 4500 |

### 12.7 Outras conquistas e ranking
| # | Entrada | Saída |
|---|---|---|
| C-01 | 50ª mensagem enviada | `fast-talker` concedida (uma vez) |
| C-02 | sequência atinge 7 | `streak-7-days` |
| C-03 | `words_learned` atinge 100 | `words-100` |
| C-04 | turma A soma 500 e B 300 na semana anterior; membro de A com XP > 0 na semana; executar `award_weekly_class_champions()` 2× | membro de A recebe `class-champion` com `context.week_start`; membro de A sem XP na semana não recebe; 2ª execução não duplica |
| R-01 | `get_ranking('people','week','avg')` | `INVALID_ARGUMENT` |
| R-02 | aluno banido com XP | ausente de `get_ranking` |
| R-03 | chamador fora do top 50 | aparece como linha extra com `is_me = true` |
| R-04 | chamador sem XP no período | linha `is_me` com `rank null`, `xp 0` |
| R-05 | `get_ranking('classes','week','avg')`, turma com 600 XP e 3 membros | `xp 200`, `members 3` |

### 12.8 Cota do tutor de IA (`consume_ai_quota`)
| # | Entrada | Saída |
|---|---|---|
| M-01 | `ai_daily_limit = 20`, 21 chamadas no mesmo dia | 20 × `true`, a 21ª `false`; `ai_usage.count = 20` |
| M-02 | aluno banido | `ACCOUNT_BANNED` |
| M-03 | limite elevado para 25 depois de esgotar 20 | próxima chamada `true` |
