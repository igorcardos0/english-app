-- 10 · start_game_session / complete_game_session: caminho feliz, fraude e erros
-- (gamificacao.md §3, casos G-09..G-31, G-33; erros.md §2.3, §3.1; SR-DA-21..27)
-- Tempo: started_at é recuado como postgres (tests.backdate_session) — now() é constante na transação.
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.seed_content();
  perform tests.create_user('V1');
  perform tests.create_user('V2');
  perform tests.create_user('V3');
  perform tests.create_user('V4');
  perform tests.create_user('OTHER');
  perform tests.create_user('BAN');
  perform tests.create_user('RL');
  perform tests.create_user('SUP');
  perform tests.create_user('REV');
  perform tests.complete_stage('V3', 'l1-s01');   -- libera S2 (10 palavras, 5 frases)
end $$;

-- ================================================================ assinatura (SR-DA-22/25/26)
select has_function('public', 'start_game_session', array['uuid','text','session_mode'], 'SR-DA-22 start_game_session(stage, game_type, mode) sem parâmetro de horário');
select has_function('public', 'complete_game_session', array['uuid','integer','integer','integer','jsonb'], 'SR-DA-25 complete_game_session sem parâmetro de XP/horário');
select is((select count(*) from pg_proc where proname in ('start_game_session','complete_game_session') and pronamespace = 'public'::regnamespace), 2::bigint,
          'SR-DA-25 uma única assinatura de cada RPC de partida');
select matches(pg_get_functiondef('public.complete_game_session(uuid,integer,integer,integer,jsonb)'::regprocedure), 'for update[\s\S]*for update',
               'SR-DA-27 complete_game_session trava sessão e daily_stats (for update) — concorrência real fica para o teste Node');

-- ================================================================ anon / sem usuário
select tests.authenticate_anon();
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, '42501', null, 'SR-DA-02 anon não executa start_game_session');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'P0001', 'AUTH_REQUIRED', '§3.1 sem sub no JWT → AUTH_REQUIRED');
select throws_ok($$select public.complete_game_session(gen_random_uuid(), 1, 0, 4, '[]')$$, 'P0001', 'AUTH_REQUIRED', '§3.3 complete sem sub → AUTH_REQUIRED');
select tests.clear_auth();

-- ================================================================ caminho feliz
select tests.authenticate_as('V1');
select tests.set('s_ok', public.start_game_session(tests.stage('l1-s01'), 'quick_quiz', 'stage') ->> 'session_id');
select results_eq(format($$select status::text, started_at = now(), user_id = auth.uid(), mode::text from public.game_sessions where id = %L$$, tests.get('s_ok')),
                  $$values ('started'::text, true, true, 'stage'::text)$$, 'SR-DA-22 sessão aberta com started_at = now() do servidor');
select tests.backdate_session(tests.get('s_ok')::uuid, 10);
select is(public.complete_game_session(tests.get('s_ok')::uuid, 10, 0, 10, tests.wr_range(1, 10)) ->> 'status', 'completed',
          'G-10 quick_quiz items 10 encerrado com 10 s → aceito');
select results_eq(format($$select status::text, xp_awarded::int, duration_seconds, local_day = tests.today(), items::int, correct::int, wrong::int, perfect
                            from public.game_sessions where id = %L$$, tests.get('s_ok')),
                  $$values ('completed'::text, 25, 10, true, 10, 10, 0, true)$$, '§4 sessão concluída grava XP, duração, dia e contagens');
-- G-22: concluir de novo
select throws_ok(format($$select public.complete_game_session(%L, 10, 0, 10, '[]')$$, tests.get('s_ok')), 'P0001', 'SESSION_ALREADY_CLOSED',
                 'G-22 completar de novo a mesma sessão → SESSION_ALREADY_CLOSED');
select is((select xp_total from public.user_stats), 25, 'G-22 XP inalterado após a 2ª tentativa');

-- ================================================================ tempo mínimo (TOO_FAST) — SR-DA-23
select is(tests.play('l1-s01', 'quick_quiz', 10, 10, 0, 9, '[]'), '{"status":"rejected","reason":"TOO_FAST","xp_awarded":0}'::jsonb,
          'G-09 quick_quiz items 10 em 9 s → rejected/TOO_FAST (mín. 10 s)');
select is(tests.play('l1-s01', 'crossword', 6, 6, 0, 19, '[]') ->> 'reason', 'TOO_FAST', 'G-11 crossword items 6 em 19 s → TOO_FAST (mín. 20 s)');
select is(tests.play('l1-s01', 'crossword', 6, 6, 0, 20, '[]') ->> 'status', 'completed', 'G-11 (fronteira) crossword items 6 em 20 s → aceito');
select is(tests.play('l1-s01', 'memory', 10, 10, 0, 19.5, '[]') ->> 'reason', 'TOO_FAST', '§3.2 memória 10 pares em 19,5 s → TOO_FAST (mín. 20 s)');
select is((select count(*) from public.game_sessions where status = 'rejected' and reject_reason = 'TOO_FAST' and xp_awarded = 0), 3::bigint,
          'erros §3.1 rejeição persiste (status rejected + reject_reason, 0 XP)');
select tests.clear_auth();

-- ================================================================ expiração (G-18)
select tests.authenticate_as('V2');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 61 * 60, '[]') ->> 'reason', 'SESSION_EXPIRED', 'G-18 sessão de 61 min → rejected/SESSION_EXPIRED');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 3600, '[]') ->> 'status', 'completed', 'G-18 (fronteira) exatamente 60 min → aceito');

-- ================================================================ contagens (INVALID_COUNTS)
select tests.set('xp_before_counts', (select xp_total from public.user_stats)::text);
select is(tests.play('l1-s01', 'memory', 10, 11, 0, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-12 correct 11 > items 10 → INVALID_COUNTS');
select is((select count(*) from public.game_sessions where reject_reason = 'INVALID_COUNTS' and items is null and correct is null and wrong is null), 1::bigint,
          'G-12 contagens inválidas não são gravadas');
select is(tests.play('l1-s01', 'memory', 3, 3, 0, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-13 memory items 3 (mín. 4) → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, 4, 6, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-14 wrong 6 → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, 0, 4, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-15 (0, 4, 10) não falhou e 0+4 < 10 → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, 8, 7, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-17 (8, 7, 10) wrong > 5 → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, -1, 5, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'SR-DA-24 correct negativo → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, 10, -1, 120, '[]') ->> 'reason', 'INVALID_COUNTS', 'SR-DA-24 wrong negativo → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', null, 4, 0, 120, '[]') ->> 'reason', 'INVALID_COUNTS', '§3.3 items nulo → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 11, 11, 0, 120, '[]') ->> 'reason', 'INVALID_COUNTS', '§3.3 memory items 11 (máx. 10) → INVALID_COUNTS');
select is(tests.play('l1-s01', 'memory', 10, 0, 5, 120, '[]') ->> 'status', 'failed', 'G-16 (0, 5, 10) → failed (válido)');
select is((select xp_total from public.user_stats)::text, tests.get('xp_before_counts'), '§3.3 rejeições/falha não creditam XP');
select tests.clear_auth();

-- ================================================================ resultados por palavra (INVALID_WORD_RESULTS)
select tests.authenticate_as('V4');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, tests.wr('tw01:1,tw02:1,tw03:1,tw21:1')) ->> 'reason', 'INVALID_WORD_RESULTS',
          'G-19 palavra de outra etapa (tw21 ∈ S2) → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'quick_quiz', 20, 20, 0, 60,
            (select jsonb_agg(jsonb_build_object('word_id', tests.word('tw01'), 'correct', true)) from generate_series(1, 51))) ->> 'reason',
          'INVALID_WORD_RESULTS', 'G-20 p_word_results com 51 itens → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60,
            jsonb_build_array(jsonb_build_object('word_id', tests.word('tw01'), 'correct', true, 'xp', 999))) ->> 'reason',
          'INVALID_WORD_RESULTS', 'G-20 objeto com chave extra → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[{"word_id":"not-a-uuid","correct":true}]') ->> 'reason', 'INVALID_WORD_RESULTS',
          'G-20 word_id não-uuid → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, jsonb_build_object('word_id', tests.word('tw01'), 'correct', true)) ->> 'reason',
          'INVALID_WORD_RESULTS', 'G-20 não-array → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[1, 2]') ->> 'reason', 'INVALID_WORD_RESULTS', 'G-20 elementos que não são objeto → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, jsonb_build_array(jsonb_build_object('word_id', tests.word('tw01'), 'correct', 'yes'))) ->> 'reason',
          'INVALID_WORD_RESULTS', 'G-20 correct não-boolean → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 5, 5, 0, 60, tests.wr_range(1, 10)) ->> 'reason', 'INVALID_WORD_RESULTS',
          'G-31 memory items 5 com 10 word_id distintos → INVALID_WORD_RESULTS');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, null) ->> 'status', 'completed', '§3.3 p_word_results nulo = [] → aceito');
select is((select count(*) from public.word_progress), 0::bigint, '§3.3 rejeições por palavra não gravam Leitner');
select tests.clear_auth();

-- ================================================================ material publicado da etapa (G-29, G-30, G-33, G-35, G-36; SR-DA-24 item E)
select tests.authenticate_as('V3');
select is(tests.play('l1-s02', 'quick_quiz', 11, 11, 0, 60, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-29 quick_quiz items 11 em etapa com 10 palavras → INVALID_COUNTS');
select is(tests.play('l1-s02', 'quick_quiz', 10, 10, 0, 60, '[]') ->> 'status', 'completed', 'G-29 (fronteira) items 10 = material → aceito');
select tests.sys_exec($$update public.sentences set published = false where key in ('ts24', 'ts25')$$);   -- l1-s02 fica com 3 frases
select is(tests.play('l1-s02', 'sentence_order', 4, 4, 0, 60, '[]') ->> 'reason', 'INVALID_COUNTS',
          'G-30 sentence_order (uses_sentences) items 4 com 3 frases publicadas → INVALID_COUNTS');
select is(tests.play('l1-s02', 'sentence_order', 3, 3, 0, 60, '[]') ->> 'status', 'completed', 'G-30 (fronteira) sentence_order items 3 = frases publicadas → aceito');
select is(tests.play('l1-s02', 'fill_blank', 6, 6, 0, 60, '[]') ->> 'status', 'completed',
          'G-35 / D-A13 fill_blank usa as palavras (example_en), não as frases: items 6 com 3 frases publicadas → aceito');
select is(tests.play('l1-s02', 'true_false', 10, 10, 0, 60, '[]') ->> 'status', 'completed',
          'G-36 / D-A13 true_false usa as palavras: 10 afirmações (design) numa etapa com 10 palavras → aceito');
select tests.clear_auth();
select tests.sys_exec($$update public.words set published = false where key = 'tw30'$$);
select tests.authenticate_as('V3');
select is(tests.play('l1-s02', 'quick_quiz', 10, 10, 0, 60, '[]') ->> 'reason', 'INVALID_COUNTS', 'G-33 1 palavra despublicada, items 10 → INVALID_COUNTS (material 9)');
select is(tests.play('l1-s02', 'quick_quiz', 9, 9, 0, 60, '[]') ->> 'status', 'completed', 'G-33 items 9 = novo material → aceito');
select is(tests.play('l1-s02', 'quick_quiz', 10, 10, 0, 60, '[]', 'free') ->> 'reason', 'INVALID_COUNTS', '§3.3 limite de material vale também no modo free');
select tests.clear_auth();

-- ================================================================ sessão alheia / inexistente (G-23)
select tests.authenticate_as('OTHER');
select tests.set('s_other', public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage') ->> 'session_id');
select tests.clear_auth();
select tests.backdate_session(tests.get('s_other')::uuid, 60);
select tests.authenticate_as('V1');
select throws_ok(format($$select public.complete_game_session(%L, 4, 0, 4, '[]')$$, tests.get('s_other')), 'P0001', 'SESSION_NOT_FOUND',
                 'G-23 completar sessão de outro aluno → SESSION_NOT_FOUND');
select throws_ok($$select public.complete_game_session(gen_random_uuid(), 4, 0, 4, '[]')$$, 'P0001', 'SESSION_NOT_FOUND', 'G-23 id inexistente → SESSION_NOT_FOUND');
select tests.clear_auth();
select is(tests.sys_value(format('select status::text from public.game_sessions where id = %L', tests.get('s_other'))), 'started',
          'G-23 a sessão do outro aluno continua aberta');

-- ================================================================ uma partida aberta por vez (G-24; SR-DA-22)
select tests.authenticate_as('SUP');
select tests.set('s_first', public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage') ->> 'session_id');
select tests.set('s_second', public.start_game_session(tests.stage('l1-s01'), 'scramble', 'stage') ->> 'session_id');
select results_eq(format($$select status::text, reject_reason from public.game_sessions where id = %L$$, tests.get('s_first')),
                  $$values ('expired'::text, 'SUPERSEDED'::text)$$, 'G-24 abrir 2ª partida → 1ª vira expired/SUPERSEDED');
select is((select count(*) from public.game_sessions where status = 'started'), 1::bigint, 'G-24 só uma partida aberta');
select tests.backdate_session(tests.get('s_first')::uuid, 120);
select throws_ok(format($$select public.complete_game_session(%L, 4, 0, 4, '[]')$$, tests.get('s_first')), 'P0001', 'SESSION_ALREADY_CLOSED',
                 'G-24 completar a 1ª (substituída) → SESSION_ALREADY_CLOSED');
select tests.clear_auth();

-- ================================================================ limite de 30 inícios/hora (G-25)
select tests.sys_exec(format($$insert into public.game_sessions (user_id, stage_id, mode, game_type, status, started_at, completed_at, reject_reason)
                               select %L, null, 'review', 'quick_quiz', 'expired', now() - interval '50 minutes', now(), 'SUPERSEDED'
                               from generate_series(1, 29)$$, tests.uid('RL')));
select tests.authenticate_as('RL');
select lives_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'G-25 30ª partida na hora → permitida');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'P0001', 'SESSION_RATE_LIMITED', 'G-25 31ª partida na hora → SESSION_RATE_LIMITED');
select tests.clear_auth();
select tests.sys_exec(format($$update public.game_sessions set started_at = now() - interval '61 minutes' where user_id = %L and status = 'expired'$$, tests.uid('RL')));
select tests.authenticate_as('RL');
select lives_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'G-25 inícios com mais de 1 h não contam');
select tests.clear_auth();

-- ================================================================ modo review e argumentos (G-26, G-27, G-21)
select tests.authenticate_as('REV');
select throws_ok($$select public.start_game_session(null, 'memory', 'review')$$, 'P0001', 'GAME_TYPE_INVALID', 'G-26 review com jogo sem review_allowed → GAME_TYPE_INVALID');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'quick_quiz', 'review')$$, 'P0001', 'INVALID_ARGUMENT', 'G-27 review com etapa → INVALID_ARGUMENT');
select throws_ok($$select public.start_game_session(null, 'memory', 'stage')$$, 'P0001', 'INVALID_ARGUMENT', '§3.1 modo stage sem etapa → INVALID_ARGUMENT');
select throws_ok($$select public.start_game_session(null, 'memory', 'free')$$, 'P0001', 'INVALID_ARGUMENT', '§3.1 modo free sem etapa → INVALID_ARGUMENT');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', null)$$, 'P0001', 'INVALID_ARGUMENT', '§3.1 modo nulo → INVALID_ARGUMENT');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'xadrez', 'stage')$$, 'P0001', 'GAME_TYPE_INVALID', '§3.1 jogo inexistente → GAME_TYPE_INVALID');
select tests.clear_auth();
select tests.sys_exec($$update public.game_types set active = false where code = 'hangman'$$);
select tests.authenticate_as('REV');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'hangman', 'stage')$$, 'P0001', 'GAME_TYPE_INVALID', '§3.1 jogo inativo → GAME_TYPE_INVALID');
select is(tests.play(null, 'match_pairs', 4, 4, 0, 60, '[]', 'review') ->> 'stage', null, '§9 review com match_pairs aceito e stage = null');
select is(tests.play(null, 'quick_quiz', 15, 15, 0, 60, '[]', 'review') ->> 'status', 'completed', '§3.3 review não tem limite de material (items 15)');
select is(tests.play(null, 'quick_quiz', 5, 5, 0, 60, tests.wr('tw01:1'), 'review') ->> 'reason', 'INVALID_WORD_RESULTS',
          'G-21 review com palavra fora do word_progress → INVALID_WORD_RESULTS');
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.word_progress (user_id, word_id, box, next_review_date) values (%L, %L, 2, public.app_today())$$,
                             tests.uid('REV'), tests.word('tw01')));
select tests.authenticate_as('REV');
select is(tests.play(null, 'quick_quiz', 5, 5, 0, 60, tests.wr('tw01:1'), 'review') ->> 'status', 'completed', 'G-21 (positivo) review com palavra do word_progress → aceito');
select tests.clear_auth();

-- ================================================================ banido (G-28; SR-DA-21)
select tests.authenticate_as('BAN');
select tests.set('s_ban', public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage') ->> 'session_id');
select tests.clear_auth();
select tests.backdate_session(tests.get('s_ban')::uuid, 120);
select tests.ban('BAN');
select tests.authenticate_as('BAN');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'P0001', 'ACCOUNT_BANNED', 'G-28 banido inicia partida → ACCOUNT_BANNED');
select throws_ok(format($$select public.complete_game_session(%L, 4, 0, 4, '[]')$$, tests.get('s_ban')), 'P0001', 'ACCOUNT_BANNED',
                 'G-28 banido conclui partida aberta antes do ban → ACCOUNT_BANNED');
select tests.clear_auth();
select tests.sys_exec(format($$update public.bans set expires_at = now() - interval '1 second', starts_at = now() - interval '1 day' where user_id = %L$$, tests.uid('BAN')));
select tests.authenticate_as('BAN');
select lives_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'SR-DA-21 ban expirado → volta a jogar');
select tests.clear_auth();

-- ================================================================ suspenso: joga normalmente (D8 — suspensão só afeta o chat)
select tests.suspend('V4');
select tests.authenticate_as('V4');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') ->> 'status', 'completed', '§5.17 suspenso continua jogando (decisão D8)');
select tests.clear_auth();

select * from finish();
rollback;
