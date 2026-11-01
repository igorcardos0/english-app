-- 03 · RLS do progresso (game_sessions, daily_stats, word_progress, streaks, user_stats, stage_progress,
-- user_achievements) × anon/dono/outro aluno/admin/banido; escrita só por RPC (modelo.md §6; SR-DA-13)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.seed_content();
  perform tests.create_user('A');
  perform tests.create_user('B');
  perform tests.create_user('ADM');
  perform tests.create_user('BAN');
  perform tests.make_admin('ADM');
end $$;

-- gera uma linha em cada tabela para A, B e BAN (partida perfeita → perfect-round)
select tests.authenticate_as('A');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, tests.wr_range(1, 4)) ->> 'status', 'completed', 'fixture: A conclui partida');
select tests.clear_auth();
select tests.authenticate_as('B');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, tests.wr_range(5, 8)) ->> 'status', 'completed', 'fixture: B conclui partida');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, tests.wr_range(9, 12)) ->> 'status', 'completed', 'fixture: BAN conclui partida (antes do ban)');
select tests.clear_auth();
select tests.ban('BAN');

-- ================================================================ anon
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.game_sessions$$,     '42501', null, '§6 anon: game_sessions → 42501');
select throws_ok($$select count(*) from public.daily_stats$$,       '42501', null, '§6 anon: daily_stats → 42501');
select throws_ok($$select count(*) from public.word_progress$$,     '42501', null, '§6 anon: word_progress → 42501');
select throws_ok($$select count(*) from public.streaks$$,           '42501', null, '§6 anon: streaks → 42501');
select throws_ok($$select count(*) from public.user_stats$$,        '42501', null, '§6 anon: user_stats → 42501');
select throws_ok($$select count(*) from public.stage_progress$$,    '42501', null, '§6 anon: stage_progress → 42501');
select throws_ok($$select count(*) from public.user_achievements$$, '42501', null, '§6 anon: user_achievements → 42501');
select tests.clear_auth();

-- ================================================================ dono (A)
select tests.authenticate_as('A');
select is((select count(*) from public.game_sessions where user_id = auth.uid()), 1::bigint, '§6 dono: vê as próprias game_sessions');
select is((select count(*) from public.game_sessions where user_id <> auth.uid()), 0::bigint, '§6 dono: não vê game_sessions de outros');
select is((select count(*) from public.daily_stats where user_id <> auth.uid()), 0::bigint, '§6 dono: não vê daily_stats de outros');
select ok((select count(*) from public.daily_stats where user_id = auth.uid()) = 1, '§6 dono: vê o próprio daily_stats');
select is((select count(*) from public.word_progress where user_id = auth.uid()), 4::bigint, '§6 dono: vê o próprio word_progress');
select is((select count(*) from public.word_progress where user_id <> auth.uid()), 0::bigint, '§6 dono: não vê word_progress de outros');
select is((select count(*) from public.streaks), 1::bigint, '§6 dono: vê só a própria streaks');
select is((select count(*) from public.user_stats), 1::bigint, '§6 dono: vê só o próprio user_stats');
select is((select count(*) from public.stage_progress), 1::bigint, '§6 dono: vê só o próprio stage_progress');
select is((select count(*) from public.user_achievements where user_id <> auth.uid()), 0::bigint, '§6 dono: não vê conquistas de outros');
select ok((select count(*) from public.user_achievements where user_id = auth.uid()) >= 1, '§6 dono: vê as próprias conquistas');
-- escritas diretas (SR-DA-13): nenhum privilégio → 42501
select throws_ok($$insert into public.daily_stats (user_id, day, xp) values (auth.uid(), public.app_today() + 1, 600)$$, '42501', null, 'SR-DA-13 INSERT daily_stats → 42501');
select throws_ok($$update public.daily_stats set xp = 9999 where user_id = auth.uid()$$, '42501', null, 'SR-DA-13 UPDATE daily_stats → 42501');
select throws_ok($$update public.user_stats set xp_total = 99999$$, '42501', null, 'SR-DA-25 UPDATE user_stats.xp_total → 42501');
select throws_ok($$insert into public.game_sessions (user_id, mode, game_type, started_at) values (auth.uid(), 'free', 'memory', now() - interval '1 day')$$, '42501', null, 'SR-DA-13 INSERT game_sessions (horário forjado) → 42501');
select throws_ok($$update public.game_sessions set started_at = now() - interval '10 minutes'$$, '42501', null, 'SR-DA-23 UPDATE game_sessions.started_at → 42501');
select throws_ok($$delete from public.game_sessions$$, '42501', null, 'SR-DA-13 DELETE game_sessions → 42501');
select throws_ok($$update public.word_progress set box = 5$$, '42501', null, 'SR-DA-13 UPDATE word_progress → 42501');
select throws_ok($$update public.streaks set current = 365$$, '42501', null, 'SR-DA-13 UPDATE streaks → 42501');
select throws_ok($$insert into public.stage_progress (user_id, stage_id, completed_at) values (auth.uid(), tests.stage('l1-s02'), now())$$, '42501', null, 'SR-DA-13 INSERT stage_progress → 42501');
select throws_ok($$insert into public.user_achievements (user_id, achievement_code) values (auth.uid(), 'words-500')$$, '42501', null, 'SR-DA-13 INSERT user_achievements → 42501');
select throws_ok($$delete from public.user_achievements$$, '42501', null, 'SR-DA-13 DELETE user_achievements → 42501');
select tests.clear_auth();
select is(tests.sys_count(format('select xp_total from public.user_stats where user_id = %L', tests.uid('A'))), 19::bigint, 'SR-DA-25 XP de A inalterado (19) após tentativas');

-- ================================================================ outro aluno (B)
select tests.authenticate_as('B');
select is((select count(*) from public.game_sessions where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: sessões de A invisíveis');
select is((select count(*) from public.daily_stats where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: daily_stats de A invisível');
select is((select count(*) from public.word_progress where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: word_progress de A invisível');
select is((select count(*) from public.streaks where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: streaks de A invisível');
select is((select count(*) from public.user_stats where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: user_stats de A invisível');
select is((select count(*) from public.stage_progress where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: stage_progress de A invisível');
select is((select count(*) from public.user_achievements where user_id = tests.uid('A')), 0::bigint, '§6 outro aluno: conquistas de A invisíveis');
select tests.clear_auth();

-- ================================================================ admin: lê tudo, não escreve direto
select tests.authenticate_as('ADM');
select is((select count(*) from public.game_sessions), tests.sys_count('select count(*) from public.game_sessions'), '§6 admin: todas as game_sessions');
select is((select count(*) from public.daily_stats), tests.sys_count('select count(*) from public.daily_stats'), '§6 admin: todos os daily_stats');
select is((select count(*) from public.word_progress), tests.sys_count('select count(*) from public.word_progress'), '§6 admin: todo word_progress');
select is((select count(*) from public.streaks), tests.sys_count('select count(*) from public.streaks'), '§6 admin: todas as streaks');
select is((select count(*) from public.user_stats), tests.sys_count('select count(*) from public.user_stats'), '§6 admin: todos os user_stats');
select is((select count(*) from public.stage_progress), tests.sys_count('select count(*) from public.stage_progress'), '§6 admin: todo stage_progress');
select is((select count(*) from public.user_achievements), tests.sys_count('select count(*) from public.user_achievements'), '§6 admin: todas as conquistas');
select throws_ok($$update public.user_stats set xp_total = 0$$, '42501', null, '§6 admin: escrita em user_stats só via RPC');
select throws_ok($$delete from public.daily_stats$$, '42501', null, '§6 admin: escrita em daily_stats só via RPC');
select tests.clear_auth();

-- ================================================================ banido: lê só o próprio
select tests.authenticate_as('BAN');
select is((select count(*) from public.game_sessions), 1::bigint, '§6 banido: S próprias (game_sessions)');
select is((select count(*) from public.daily_stats where user_id <> auth.uid()), 0::bigint, '§6 banido: não vê daily_stats de outros');
select is((select count(*) from public.word_progress), 4::bigint, '§6 banido: S próprias (word_progress)');
select is((select count(*) from public.streaks), 1::bigint, '§6 banido: S própria (streaks)');
select is((select count(*) from public.user_stats), 1::bigint, '§6 banido: S própria (user_stats)');
select is((select count(*) from public.stage_progress), 1::bigint, '§6 banido: S própria (stage_progress)');
select ok((select count(*) from public.user_achievements) >= 1 and (select count(*) from public.user_achievements where user_id <> auth.uid()) = 0,
          '§6 banido: S próprias (user_achievements)');
select throws_ok($$update public.daily_stats set xp = 0$$, '42501', null, '§6 banido: UPDATE daily_stats → 42501');
select tests.clear_auth();

select * from finish();
rollback;
