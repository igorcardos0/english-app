-- 12 · Etapa, desbloqueio, trilha e conquistas (gamificacao.md §3.1, §9, §10; casos E-01..E-07, C-01..C-04;
-- SR-DA-26 conquistas de horário pelo relógio do servidor)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.seed_content();
  perform tests.sys_exec('delete from public.classes');
  foreach k in array array['E1','E2','E3','E4','NEW','W1','W5','TW','FT','MA1','MA2','MA3','MA4','MB1','NOCLS'] loop
    perform tests.create_user(k);
  end loop;
end $$;

-- ================================================================ desbloqueio e disponibilidade (E-05..E-07)
select tests.authenticate_as('NEW');
select throws_ok($$select public.start_game_session(tests.stage('l1-s02'), 'memory', 'stage')$$, 'P0001', 'STAGE_LOCKED', 'E-05 aluno novo inicia etapa 2 do nível 1 → STAGE_LOCKED');
select throws_ok($$select public.start_game_session(tests.stage('l1-s02'), 'memory', 'free')$$, 'P0001', 'STAGE_LOCKED', '§3.1 modo free também exige desbloqueio');
select lives_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'E-06 aluno novo inicia etapa 1 do nível 1 → ok');
select throws_ok($$select public.start_game_session(tests.stage('l1-s03'), 'memory', 'stage')$$, 'P0001', 'STAGE_NOT_AVAILABLE', 'E-07 etapa não publicada → STAGE_NOT_AVAILABLE');
select throws_ok($$select public.start_game_session(tests.stage('l2-s01'), 'memory', 'stage')$$, 'P0001', 'STAGE_NOT_AVAILABLE', 'E-07 etapa de nível não publicado → STAGE_NOT_AVAILABLE');
select throws_ok($$select public.start_game_session(gen_random_uuid(), 'memory', 'stage')$$, 'P0001', 'STAGE_NOT_AVAILABLE', 'E-07 etapa inexistente → STAGE_NOT_AVAILABLE');

-- get_stage_content / get_study_path
select tests.set('sc', public.get_stage_content(tests.stage('l1-s01'))::text);
select results_eq($$select jsonb_array_length(tests.get('sc')::jsonb -> 'words'), jsonb_array_length(tests.get('sc')::jsonb -> 'sentences'),
                          jsonb_array_length(tests.get('sc')::jsonb -> 'game_types'), (tests.get('sc')::jsonb ->> 'unlocked')::boolean,
                          tests.get('sc')::jsonb #>> '{stage,key}', (tests.get('sc')::jsonb #>> '{progress,games_required}')::int$$,
                  $$values (20, 5, 12, true, 'l1-s01'::text, 3)$$, '§8 get_stage_content: 20 palavras, 5 frases, 12 jogos ativos, desbloqueada');
select is((select count(*) from jsonb_array_elements(tests.get('sc')::jsonb -> 'words') w where w ? 'id' and w ? 'distractors_en' and w ? 'crossword_clue'), 20::bigint,
          '§8 get_stage_content traz os campos de jogo de cada palavra');
select throws_ok($$select public.get_stage_content(tests.stage('l1-s03'))$$, 'P0001', 'STAGE_NOT_AVAILABLE', '§8 get_stage_content de etapa não publicada → STAGE_NOT_AVAILABLE');
select is((public.get_stage_content(tests.stage('l1-s02')) ->> 'unlocked')::boolean, false, '§8 get_stage_content informa etapa bloqueada');
select tests.set('sp', public.get_study_path()::text);
select results_eq($$select jsonb_array_length(tests.get('sp')::jsonb), jsonb_array_length(tests.get('sp')::jsonb -> 0 -> 'stages'),
                          (tests.get('sp')::jsonb #>> '{0,stages,0,unlocked}')::boolean, (tests.get('sp')::jsonb #>> '{0,stages,1,unlocked}')::boolean$$,
                  $$values (1, 2, true, false)$$, '§3.1 get_study_path: só publicados (1 nível, 2 etapas); 1ª desbloqueada, 2ª bloqueada');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select public.get_study_path()$$, '42501', null, 'SR-DA-02 anon não executa get_study_path');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.get_stage_content(tests.stage('l1-s01'))$$, 'P0001', 'AUTH_REQUIRED', '§8 get_stage_content sem sub → AUTH_REQUIRED');
select throws_ok($$select public.get_study_path()$$, 'P0001', 'AUTH_REQUIRED', '§8 get_study_path sem sub → AUTH_REQUIRED');
select throws_ok($$select * from public.due_reviews(10)$$, 'P0001', 'AUTH_REQUIRED', '§8 due_reviews sem sub → AUTH_REQUIRED');
select tests.clear_auth();

-- ================================================================ conclusão de etapa (E-01)
select tests.authenticate_as('E1');
select is(tests.play('l1-s01', 'memory', 4, 4, 1, 60, '[]') -> 'stage' -> 'game_types_completed', '["memory"]'::jsonb, 'E-01 1ª partida: game_types_completed = [memory]');
select is(tests.play('l1-s01', 'scramble', 4, 4, 1, 60, '[]') -> 'stage' ->> 'completed', 'false', 'E-01 2 tipos → etapa ainda não concluída');
select tests.set('e01', tests.play('l1-s01', 'word_search', 4, 4, 1, 60, '[]')::text);
select results_eq($$select (tests.get('e01')::jsonb #>> '{stage,completed}')::boolean, (tests.get('e01')::jsonb #>> '{stage,just_completed}')::boolean,
                          (tests.get('e01')::jsonb #>> '{stage,games_completed}')::int, (tests.get('e01')::jsonb #>> '{stage,next_stage_id}')::uuid$$,
                  $$select true, true, 3, tests.stage('l1-s02')$$, 'E-01 3ª partida: completed, just_completed, 3 jogos, next_stage_id = etapa 2');
select ok(tests.get('e01')::jsonb -> 'new_achievements' @> '[{"code":"first-lesson","title_pt":"Primeira lição"}]', 'E-01 conquista first-lesson');
select is((select stages_completed from public.user_stats), 1, 'E-01 user_stats.stages_completed = 1');
select is((select game_types_completed from public.stage_progress), array['memory','scramble','word_search'], '§9 conjunto ordenado, sem repetição');
select tests.set('e01b', tests.play('l1-s01', 'hangman', 4, 4, 1, 60, '[]')::text);
select results_eq($$select (tests.get('e01b')::jsonb #>> '{stage,just_completed}')::boolean, (select stages_completed from public.user_stats)$$,
                  $$values (false, 1)$$, '§9 4º tipo: just_completed false e stages_completed não soma de novo');
select lives_ok($$select public.start_game_session(tests.stage('l1-s02'), 'memory', 'stage')$$, '§3.1 etapa anterior concluída → etapa 2 desbloqueada');
select lives_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, '§3.1 etapa já concluída continua desbloqueada');
select tests.clear_auth();

-- E-02 / E-03 / E-04
select tests.authenticate_as('E2');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') #>> '{stage,games_completed}', '1', 'E-02 memória 1ª vez → games_completed 1');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') #>> '{stage,games_completed}', '1', 'E-02 memória 2ª vez → games_completed continua 1');
select tests.clear_auth();
select tests.authenticate_as('E3');
select tests.set('e03', tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]', 'free')::text);
select is((select count(*) from public.stage_progress), 0::bigint, 'E-03 modo free → stage_progress inalterado');
select ok((tests.get('e03')::jsonb ->> 'xp_awarded')::int > 0 and (tests.get('e03')::jsonb #>> '{streak,extended}')::boolean, '§9 modo free dá XP e sequência');
select is(tests.get('e03')::jsonb #>> '{stage,games_completed}', '0', '§9 modo free devolve stage com 0 jogos');
select tests.clear_auth();
select tests.authenticate_as('E4');
select is(tests.play('l1-s01', 'memory', 10, 0, 5, 60, '[]') #>> '{stage,games_completed}', '0', 'E-04 partida falhada em modo stage → stage_progress inalterado');
select is((select count(*) from public.stage_progress), 0::bigint, 'E-04 nenhuma linha em stage_progress');
select tests.clear_auth();

-- ================================================================ words-100 / words-500 (C-03)
select tests.sys_exec($$insert into public.words (key, en, pt, part_of_speech, example_en, example_pt, distractors_en, distractors_pt, crossword_clue, published)
                        select 'tx' || lpad(n::text, 3, '0'), 'extra' || n, 'extra' || n, 'noun', 'e', 'e', array['a','b','c'], array['a','b','c'], 'pista', true
                          from generate_series(1, 499) n$$);
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date, learned_at)
                               select %L, w.id, 3, public.app_today() + 4, now() - interval '30 days' from public.words w
                                where w.key ~ '^tx' and substr(w.key, 3)::int <= 99$$, tests.uid('W1')));
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date) values (%L, %L, 2, public.app_today())$$, tests.uid('W1'), tests.word('tw01')));
select tests.authenticate_as('W1');
select tests.set('c03', tests.play('l1-s01', 'memory', 4, 4, 1, 60, tests.wr('tw01:1'))::text);
select is((tests.get('c03')::jsonb ->> 'words_learned')::int, 100, 'C-03 words_learned atinge 100');
select ok(tests.get('c03')::jsonb -> 'new_achievements' @> '[{"code":"words-100"}]', 'C-03 words_learned = 100 → words-100');
select ok(not (tests.get('c03')::jsonb -> 'new_achievements' @> '[{"code":"words-500"}]'), '§10 words-500 ainda não');
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date, learned_at)
                               select %L, w.id, 3, public.app_today() + 4, now() - interval '30 days' from public.words w where w.key ~ '^tx'$$, tests.uid('W5')));
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date) values (%L, %L, 2, public.app_today())$$, tests.uid('W5'), tests.word('tw01')));
select tests.authenticate_as('W5');
select tests.set('c03b', tests.play('l1-s01', 'memory', 10, 1, 5, 60, tests.wr('tw01:1'))::text);
select results_eq($$select tests.get('c03b')::jsonb ->> 'status', (tests.get('c03b')::jsonb ->> 'words_learned')::int$$, $$values ('failed'::text, 500)$$,
                  '§10 partida falhada aplica Leitner: words_learned 500');
select ok(tests.get('c03b')::jsonb -> 'new_achievements' @> '[{"code":"words-500"},{"code":"words-100"}]', '§10 words-100/500 avaliadas também em partida falhada');
select tests.clear_auth();

-- ================================================================ conquistas de horário pelo relógio do servidor (SR-DA-26)
select tests.set('tw_expected', public.time_window_achievement(now()));
select tests.authenticate_as('TW');
select tests.set('tw_resp', (tests.play('l1-s01', 'memory', 4, 4, 1, 60, '[]') -> 'new_achievements')::text);
select ok(case when tests.get('tw_expected') is null
               then not (tests.get('tw_resp')::jsonb @> '[{"code":"early-bird"}]') and not (tests.get('tw_resp')::jsonb @> '[{"code":"night-owl-mode"}]')
               else tests.get('tw_resp')::jsonb @> jsonb_build_array(jsonb_build_object('code', tests.get('tw_expected'))) end,
          'SR-DA-26 / H-01..H-09 concluir agora concede exatamente time_window_achievement(now()) (' || coalesce(tests.get('tw_expected'), 'nenhuma') || ')');
select tests.clear_auth();

-- ================================================================ fast-talker (C-01)
select tests.sys_exec(format('update public.user_stats set messages_sent = 48 where user_id = %L', tests.uid('FT')));
select tests.authenticate_as('FT');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'mensagem 49')$$, 'C-01 49ª mensagem');
select is((select count(*) from public.user_achievements where achievement_code = 'fast-talker'), 0::bigint, 'C-01 49 mensagens → sem fast-talker');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'mensagem 50')$$, 'C-01 50ª mensagem');
select is((select count(*) from public.user_achievements where achievement_code = 'fast-talker'), 1::bigint, 'C-01 50ª mensagem enviada → fast-talker concedida');
select lives_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'mensagem 51')$$, 'C-01 51ª mensagem');
select results_eq($$select (select count(*) from public.user_achievements where achievement_code = 'fast-talker'), (select messages_sent from public.user_stats)::bigint$$,
                  $$values (1::bigint, 51::bigint)$$, 'C-01 concedida uma vez; messages_sent = 51');
select tests.clear_auth();

-- ================================================================ class-champion (C-04) via service_role
do $$
declare
  v_ws date := date_trunc('week', public.app_today()::timestamp)::date - 7;
begin
  perform tests.create_class('Turma A', 'AAAA-2A2');
  perform tests.create_class('Turma B', 'BBBB-3B3');
  perform tests.add_member('MA1', 'Turma A');
  perform tests.add_member('MA2', 'Turma A');
  perform tests.add_member('MA3', 'Turma A');
  perform tests.add_member('MA4', 'Turma A');
  perform tests.add_member('MB1', 'Turma B');
  perform tests.sys_exec(format($q$insert into public.daily_stats (user_id, day, xp) values
     (%L, %L::date, 300), (%L, %L::date + 6, 200), (%L, %L::date + 7, 900), (%L, %L::date, 1000), (%L, %L::date + 3, 300), (%L, %L::date - 1, 5000)$q$,
     tests.uid('MA1'), v_ws, tests.uid('MA2'), v_ws, tests.uid('MA3'), v_ws, tests.uid('MA4'), v_ws, tests.uid('MB1'), v_ws, tests.uid('MB1'), v_ws));
  perform tests.ban('MA4');
  perform tests.set('ws', v_ws::text);
end $$;
select tests.authenticate_as('MA1');
select throws_ok($$select public.award_weekly_class_champions()$$, '42501', null, 'SR-DA-04 authenticated não executa award_weekly_class_champions');
select tests.clear_auth();
select tests.authenticate_service();
select tests.set('cc1', public.award_weekly_class_champions()::text);
select tests.set('cc2', public.award_weekly_class_champions()::text);
select tests.clear_auth();
select results_eq($$select (tests.get('cc1')::jsonb ->> 'week_start')::date, (tests.get('cc1')::jsonb ->> 'week_end')::date,
                          tests.get('cc1')::jsonb -> 'champion_class_ids', (tests.get('cc1')::jsonb ->> 'awarded')::int$$,
                  $$select tests.get('ws')::date, tests.get('ws')::date + 6, jsonb_build_array(tests.class_id('Turma A')), 2$$,
                  'C-04 semana anterior seg..dom; turma A (500 sem banido) vence B (300; XP fora da semana ignorado); 2 concedidas');
-- filtrado pelos usuários do arquivo: o E2E/cron pode ter concedido class-champion a outras contas do banco local (O3-DA-03)
select set_eq($$select user_id from public.user_achievements where achievement_code = 'class-champion' and user_id in (select id from tests.users)$$,
              array[tests.uid('MA1'), tests.uid('MA2')],
              'C-04 só membros de A com XP > 0 na semana (MA3 sem XP na semana e MA4 banido não recebem)');
select is(tests.sys_value(format($$select context ->> 'week_start' from public.user_achievements where user_id = %L and achievement_code = 'class-champion'$$, tests.uid('MA1'))),
          tests.get('ws'), 'C-04 context.week_start gravado');
select is(tests.sys_value(format($$select context ->> 'class_id' from public.user_achievements where user_id = %L and achievement_code = 'class-champion'$$, tests.uid('MA1'))),
          tests.class_id('Turma A')::text, 'C-04 context.class_id gravado');
select is((tests.get('cc2')::jsonb ->> 'awarded')::int, 0, 'C-04 2ª execução não duplica');
select is(tests.sys_count($$select count(*) from public.user_achievements where achievement_code = 'class-champion'
                                and user_id in (select u.id from tests.users u)$$), 2::bigint, 'C-04 continua 2 conquistas');

select * from finish();
rollback;
