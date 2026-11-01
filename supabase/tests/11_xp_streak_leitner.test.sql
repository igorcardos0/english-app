-- 11 · XP, teto diário, níveis, meta diária, sequência e Leitner pelo fluxo real da partida
-- (gamificacao.md §4–§8; casos G-01..G-08, G-32, S-01..S-10 integrados, L-01..L-09; SR-DA-25)
-- Estado anterior (streaks, daily_stats, word_progress) é montado como postgres em relação a app_today().
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.seed_content();
  -- settings nos padrões documentados (independe do seed)
  perform tests.sys_exec($q$update public.settings set xp_game_base = 10, xp_per_correct = 1, xp_game_cap = 20, xp_perfect_bonus = 5, xp_daily_cap = 600$q$);
  foreach k in array array['X1','X2','X3','X4','X5','X6','X7','X8','X9','X10','S03','S04','S06','S07','S09','L','DR'] loop
    perform tests.create_user(k);
  end loop;
end $$;

-- ================================================================ XP (§4)
select tests.authenticate_as('X1');
select tests.set('g01', tests.play('l1-s01', 'memory', 10, 8, 2, 120, '[]')::text);
select is(tests.get('g01')::jsonb ->> 'status', 'completed', 'G-01 memory 120 s (8, 2, 10) → completed');
select is((tests.get('g01')::jsonb ->> 'xp_awarded')::int, 18, 'G-01 xp_awarded 18');
select is((select perfect from public.game_sessions order by started_at desc limit 1), false, 'G-01 perfect false');
select is(tests.get('g01')::jsonb -> 'streak', '{"current":1,"longest":1,"freezes":0,"extended":true,"freezes_used":0}'::jsonb,
          'S-01 (integrado) 1º jogo concluído → sequência (1,1,0,true,0)');
select results_eq($$select current, longest, last_active_date = tests.today() from public.streaks$$, $$values (1, 1, true)$$, 'S-01 streaks gravada com o dia de Brasília');
select is(tests.get('g01')::jsonb -> 'daily_goal', '{"minutes_today":2,"goal_minutes":10,"reached":false}'::jsonb, '§7 meta: 120 s = 2 min de 10');
select results_eq($$select xp, active_seconds, games_completed, games_failed, perfect_games from public.daily_stats where day = tests.today()$$,
                  $$values (18, 120, 1, 0, 0)$$, '§4 daily_stats atualizado (xp, active_seconds, jogos)');
select is((tests.get('g01')::jsonb ->> 'level')::int, 1, '§5 nível 1 com 18 XP');
select is(tests.play('l1-s01', 'scramble', 4, 4, 0, 60, '[]') -> 'streak' ->> 'extended', 'false', 'S-02 (integrado) 2º jogo no mesmo dia → extended false');
select tests.clear_auth();

select tests.authenticate_as('X2');
select tests.set('g02', tests.play('l1-s01', 'memory', 10, 10, 0, 120, '[]')::text);
select is((tests.get('g02')::jsonb ->> 'xp_awarded')::int, 25, 'G-02 memory perfeita (10, 0, 10) → 25');
select ok(tests.get('g02')::jsonb -> 'new_achievements' @> '[{"code":"perfect-round","title_pt":"Rodada perfeita"}]', 'G-02 conquista perfect-round');
select is((select perfect_games from public.user_stats), 1, 'G-02 user_stats.perfect_games = 1');
select ok(not (tests.play('l1-s01', 'scramble', 4, 4, 0, 60, '[]') -> 'new_achievements' @> '[{"code":"perfect-round"}]'),
          '§10 perfect-round concedida uma vez (não volta em new_achievements)');
select tests.clear_auth();

select tests.authenticate_as('X3');
select is((tests.play('l1-s01', 'quick_quiz', 15, 15, 1, 120, '[]') ->> 'xp_awarded')::int, 20, 'G-03 quick_quiz (15, 1, 15) → 20 (cap, sem bônus)');
select is((tests.play('l1-s01', 'quick_quiz', 20, 20, 0, 120, '[]') ->> 'xp_awarded')::int, 25, 'G-04 quick_quiz (20, 0, 20) → 25');
select is((select max(xp_awarded) from public.game_sessions), 25::smallint, 'SR-DA-25 XP por partida ≤ 25 com os padrões');
select tests.clear_auth();

select tests.authenticate_as('X4');
select is((tests.play('l1-s01', 'hangman', 4, 4, 0, 60, '[]') ->> 'xp_awarded')::int, 19, 'G-05 hangman (4, 0, 4) 60 s → 19');
select tests.clear_auth();

-- G-06 teto parcial
select tests.sys_exec(format($$insert into public.daily_stats (user_id, day, xp) values (%L, public.app_today(), 590)$$, tests.uid('X5')));
select tests.authenticate_as('X5');
select tests.set('g06', tests.play('l1-s01', 'memory', 10, 10, 0, 120, '[]')::text);
select results_eq($$select (tests.get('g06')::jsonb ->> 'xp_awarded')::int, (tests.get('g06')::jsonb ->> 'xp_today')::int, (tests.get('g06')::jsonb ->> 'daily_cap_reached')::boolean$$,
                  $$values (10, 600, true)$$, 'G-06 XP de hoje 590 + partida de 25 → xp_awarded 10, xp_today 600, daily_cap_reached true');
select is((select xp_total from public.user_stats), 10, 'G-06 user_stats.xp_total soma só o creditado');
select tests.clear_auth();

-- G-07 teto esgotado: 0 XP, mas sequência e etapa contam
select tests.sys_exec(format($$insert into public.daily_stats (user_id, day, xp) values (%L, public.app_today(), 600)$$, tests.uid('X6')));
select tests.authenticate_as('X6');
select tests.set('g07', tests.play('l1-s01', 'memory', 10, 10, 0, 120, '[]')::text);
select results_eq($$select tests.get('g07')::jsonb ->> 'status', (tests.get('g07')::jsonb ->> 'xp_awarded')::int, tests.get('g07')::jsonb -> 'streak' ->> 'extended',
                          tests.get('g07')::jsonb -> 'stage' ->> 'games_completed'$$,
                  $$values ('completed'::text, 0, 'true'::text, '1'::text)$$, 'G-07 XP de hoje 600 → completed, 0 XP; sequência e etapa contam');
select is((select xp from public.daily_stats where day = tests.today()), 600, 'G-07 daily_stats.xp nunca passa do teto');
select tests.clear_auth();

-- G-08 / S-10 / L-08 partida falhada
select tests.sys_exec(format($$update public.streaks set current = 3, longest = 5, last_active_date = public.app_today() - 1, freezes = 1 where user_id = %L$$, tests.uid('X7')));
select tests.authenticate_as('X7');
select tests.set('g08', tests.play('l1-s01', 'crossword', 10, 3, 5, 180, tests.wr('tw01:1,tw02:0'))::text);
select results_eq($$select tests.get('g08')::jsonb ->> 'status', (tests.get('g08')::jsonb ->> 'xp_awarded')::int, tests.get('g08')::jsonb -> 'streak' ->> 'extended'$$,
                  $$values ('failed'::text, 0, 'false'::text)$$, 'G-08 crossword (3, 5, 10) 180 s → failed, 0 XP, extended false');
select results_eq($$select games_failed, games_completed, active_seconds from public.daily_stats where day = tests.today()$$, $$values (1, 0, 180)$$,
                  'G-08 games_failed + 1; §7 partida falhada também soma minutos');
select results_eq($$select current, longest, last_active_date = tests.today() - 1, freezes::int from public.streaks$$, $$values (3, 5, true, 1)$$,
                  'S-10 partida falhada → streaks inalterado');
select is((tests.get('g08')::jsonb -> 'streak' ->> 'current')::int, 3, '§6 falha devolve a sequência exibida (3)');
select set_eq($$select box::int || ':' || times_correct || ':' || times_wrong from public.word_progress$$, array['1:1:0', '1:0:1'],
              'G-08 / L-08 Leitner aplicado na partida falhada');
select is((select count(*) from public.stage_progress), 0::bigint, 'E-04 (via G-08) falha não conta etapa');
select tests.clear_auth();

-- G-32 duplicatas agregadas
select tests.authenticate_as('X8');
select tests.set('g32', tests.play('l1-s01', 'memory', 4, 4, 1, 60, tests.wr('tw01:1,tw02:1,tw03:1,tw04:1,tw01:0'))::text);
select results_eq($$select tests.get('g32')::jsonb ->> 'status', (tests.get('g32')::jsonb ->> 'xp_awarded')::int$$, $$values ('completed'::text, 14)$$,
                  'G-32 memory (4, 1, 4) com 5 resultados → completed, 14 XP');
select results_eq($$select box::int, times_correct, times_wrong from public.word_progress where word_id = tests.word('tw01')$$, $$values (1, 0, 1)$$,
                  'G-32 / L-07 palavra repetida com um false conta como erro (caixa 1, times_wrong 1)');
select is((select count(*) from public.word_progress), 4::bigint, '§3.3 duplicatas não inflam: 4 palavras distintas → 4 linhas');
select tests.clear_auth();

-- níveis (level_up)
select tests.sys_exec(format('update public.user_stats set xp_total = 90 where user_id = %L', tests.uid('X9')));
select tests.authenticate_as('X9');
select tests.set('lv', tests.play('l1-s01', 'memory', 10, 8, 2, 120, '[]')::text);
select results_eq($$select (tests.get('lv')::jsonb ->> 'xp_total')::int, (tests.get('lv')::jsonb ->> 'level')::int, (tests.get('lv')::jsonb ->> 'level_up')::boolean$$,
                  $$values (108, 2, true)$$, '§5 90 + 18 = 108 XP → nível 2, level_up true');
select tests.clear_auth();

-- meta diária e teto de 900 s por partida
select tests.sys_exec(format('update public.profiles set daily_goal_minutes = 5 where id = %L', tests.uid('X10')));
select tests.authenticate_as('X10');
select is(tests.play('l1-s01', 'memory', 10, 8, 2, 1200, '[]') -> 'daily_goal', '{"minutes_today":15,"goal_minutes":5,"reached":true}'::jsonb,
          '§4/§7 active_seconds soma no máximo 900 s por partida (1200 s → 15 min) e meta de 5 min atingida');
select tests.clear_auth();

-- ================================================================ Sequência integrada (§6)
select tests.sys_exec(format($$update public.streaks set current = 3, longest = 5, last_active_date = public.app_today() - 1, freezes = 0 where user_id = %L$$, tests.uid('S03')));
select tests.authenticate_as('S03');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') -> 'streak', '{"current":4,"longest":5,"freezes":0,"extended":true,"freezes_used":0}'::jsonb,
          'S-03 (integrado) jogou ontem → current 4');
select tests.clear_auth();
select tests.sys_exec(format($$update public.streaks set current = 4, longest = 4, last_active_date = public.app_today() - 2, freezes = 1 where user_id = %L$$, tests.uid('S04')));
select tests.authenticate_as('S04');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') -> 'streak', '{"current":5,"longest":5,"freezes":0,"extended":true,"freezes_used":1}'::jsonb,
          'S-04 (integrado) lacuna 1 coberta → consome 1 protetor');
select results_eq($$select current, freezes::int from public.streaks$$, $$values (5, 0)$$, 'S-04 protetor consumido gravado');
select tests.clear_auth();
select tests.sys_exec(format($$update public.streaks set current = 4, longest = 9, last_active_date = public.app_today() - 3, freezes = 1 where user_id = %L$$, tests.uid('S06')));
select tests.authenticate_as('S06');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') -> 'streak', '{"current":1,"longest":9,"freezes":1,"extended":true,"freezes_used":0}'::jsonb,
          'S-06 (integrado) lacuna 2 não coberta → recomeça em 1, protetor mantido');
select tests.clear_auth();
select tests.sys_exec(format($$update public.streaks set current = 6, longest = 6, last_active_date = public.app_today() - 1, freezes = 0 where user_id = %L$$, tests.uid('S07')));
select tests.authenticate_as('S07');
select tests.set('s07', tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]')::text);
select is(tests.get('s07')::jsonb -> 'streak', '{"current":7,"longest":7,"freezes":1,"extended":true,"freezes_used":0}'::jsonb, 'S-07 (integrado) 7º dia ganha protetor');
select ok(tests.get('s07')::jsonb -> 'new_achievements' @> '[{"code":"streak-7-days"}]', 'C-02 sequência atinge 7 → streak-7-days');
select tests.clear_auth();
select tests.sys_exec(format($$update public.streaks set current = 29, longest = 29, last_active_date = public.app_today() - 1, freezes = 2 where user_id = %L$$, tests.uid('S09')));
select tests.authenticate_as('S09');
select ok(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') -> 'new_achievements' @> '[{"code":"streak-30-days"}]', '§10 sequência atinge 30 → streak-30-days');
select tests.clear_auth();

-- ================================================================ Leitner integrado (§8)
-- L: tw03 caixa 2 vencida; tw04 caixa 2 vence amanhã; tw05 caixa 4 aprendida; tw06 caixa 5 vencida
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date, times_correct, times_wrong, learned_at) values
   (%1$L, %2$L, 2, public.app_today(),     1, 0, null),
   (%1$L, %3$L, 2, public.app_today() + 1, 1, 0, null),
   (%1$L, %4$L, 4, public.app_today() - 3, 3, 0, now() - interval '20 days'),
   (%1$L, %5$L, 5, public.app_today() - 1, 4, 0, now() - interval '40 days')$$,
   tests.uid('L'), tests.word('tw03'), tests.word('tw04'), tests.word('tw05'), tests.word('tw06')));
select tests.sys_exec(format('update public.user_stats set words_learned = 2 where user_id = %L', tests.uid('L')));
select tests.authenticate_as('L');
select tests.set('lt', tests.play('l1-s01', 'memory', 10, 8, 2, 120, tests.wr('tw01:1,tw02:0,tw03:1,tw04:1,tw05:0,tw06:1,tw07:1,tw07:0'))::text);
select is(tests.get('lt')::jsonb ->> 'status', 'completed', 'fixture Leitner: partida aceita');
select results_eq($$select box::int, next_review_date - tests.today(), times_correct, times_wrong from public.word_progress where word_id = tests.word('tw01')$$,
                  $$values (1, 1, 1, 0)$$, 'L-01 palavra nova, acertou → caixa 1, revisão D+1, times_correct 1');
select results_eq($$select box::int, next_review_date - tests.today(), times_correct, times_wrong from public.word_progress where word_id = tests.word('tw02')$$,
                  $$values (1, 1, 0, 1)$$, 'L-02 palavra nova, errou → caixa 1, revisão D+1, times_wrong 1');
select results_eq($$select box::int, next_review_date - tests.today(), learned_at is not null from public.word_progress where word_id = tests.word('tw03')$$,
                  $$values (3, 4, true)$$, 'L-03 caixa 2 vencida, acertou → caixa 3, D+4, learned_at gravado');
select results_eq($$select box::int, next_review_date - tests.today(), times_correct from public.word_progress where word_id = tests.word('tw04')$$,
                  $$values (2, 1, 2)$$, 'L-04 caixa 2 não vencida, acertou → caixa e data inalteradas (times_correct +1)');
select results_eq($$select box::int, next_review_date - tests.today(), learned_at < now() - interval '19 days' from public.word_progress where word_id = tests.word('tw05')$$,
                  $$values (1, 1, true)$$, 'L-05 caixa 4 aprendida, errou → caixa 1, D+1, learned_at mantido');
select results_eq($$select box::int, next_review_date - tests.today() from public.word_progress where word_id = tests.word('tw06')$$,
                  $$values (5, 15)$$, 'L-06 caixa 5 vencida, acertou → caixa 5, D+15');
select results_eq($$select box::int, times_correct, times_wrong from public.word_progress where word_id = tests.word('tw07')$$,
                  $$values (1, 0, 1)$$, 'L-07 mesma palavra 2× com um false → tratada como erro');
select is((tests.get('lt')::jsonb ->> 'words_learned')::int, 3, 'L-03 words_learned +1 (tw03 nova; tw05 e tw06 mantêm learned_at)');
select is((select words_learned from public.user_stats), 3, '§8 user_stats.words_learned = palavras com learned_at');

-- due_reviews (L-09)
select throws_ok($$select * from public.due_reviews(0)$$, 'P0001', 'INVALID_ARGUMENT', 'L-09 due_reviews(0) → INVALID_ARGUMENT');
select throws_ok($$select * from public.due_reviews(51)$$, 'P0001', 'INVALID_ARGUMENT', 'L-09 due_reviews(51) → INVALID_ARGUMENT (SR-DA-52 ≤ 50)');
select throws_ok($$select * from public.due_reviews(null)$$, 'P0001', 'INVALID_ARGUMENT', 'L-09 due_reviews(null) → INVALID_ARGUMENT');
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date) values
   (%1$L, %2$L, 3, public.app_today() - 2), (%1$L, %3$L, 1, public.app_today()), (%1$L, %4$L, 1, public.app_today() + 1), (%1$L, %5$L, 1, public.app_today() - 5)$$,
   tests.uid('DR'), tests.word('tw10'), tests.word('tw11'), tests.word('tw12'), tests.word('tw40')));
select tests.authenticate_as('DR');
select results_eq($$select key, box::int from public.due_reviews(10)$$, $$values ('tw10'::text, 3), ('tw11'::text, 1)$$,
                  '§8 due_reviews: só vencidas e publicadas (tw40 despublicada fora), ordem next_review_date');
select is((select count(*) from public.due_reviews(1)), 1::bigint, 'SR-DA-52 due_reviews respeita p_limit');
select tests.clear_auth();

select * from finish();
rollback;
