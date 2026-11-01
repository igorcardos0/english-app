-- 71 · D-A5 / SR-DA-21: banimento bloqueia TODAS as RPCs do aluno (assert_active_user → ACCOUNT_BANNED, mesmo com
-- JWT válido); suspensão bloqueia SÓ o chat (CHAT_SUSPENDED ao escrever e ao abrir DM). Exceção deliberada:
-- delete_my_account continua disponível ao banido (direito de exclusão, LGPD art. 18 VI).
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
begin
  perform tests.seed_content();
  perform tests.create_user('BAN');
  perform tests.create_user('SUS');
  perform tests.create_user('A');
  perform tests.create_user('EXP');
  perform tests.create_user('REV');
  perform tests.create_class('Turma Q', 'QQQQ-2Q2');
  perform tests.add_member('BAN', 'Turma Q');
  perform tests.add_member('SUS', 'Turma Q');
end $$;

-- partida aberta antes do ban (para provar que complete também é barrado)
select tests.authenticate_as('BAN');
select tests.set('s_ban', public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage') ->> 'session_id');
select tests.clear_auth();
select tests.backdate_session(tests.get('s_ban')::uuid, 120);
select tests.ban('BAN');

-- ================================================================ estrutura: toda RPC do aluno passa por assert_active_user
select is_empty($$
  select p.oid::regprocedure::text
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and has_function_privilege('authenticated', p.oid, 'EXECUTE')
     and p.proname !~ '^admin_'
     and p.proname not in ('is_admin', 'can_access_room', 'my_class_id', 'delete_my_account')
     and p.prosrc !~ 'public\.assert_active_user\(\)'
$$, 'D-A5 toda RPC do aluno (exceto delete_my_account e helpers de policy) chama assert_active_user()');
select ok((select p.prosrc ~ 'public\.assert_active_user\(\)' from pg_proc p where p.oid = 'public.messages_before_insert()'::regprocedure),
          'D-A5 o trigger do chat também chama assert_active_user()');

-- ================================================================ banido: cada RPC do aluno → ACCOUNT_BANNED
select tests.authenticate_as('BAN');
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 start_game_session');
select throws_ok(format('select public.complete_game_session(%L, 4, 0, 4, %L)', tests.get('s_ban'), '[]'), 'P0001', 'ACCOUNT_BANNED',
                 'D-A5 complete_game_session (partida aberta antes do ban)');
select throws_ok($$select * from public.due_reviews(10)$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 due_reviews');
select throws_ok($$select public.get_stage_content(tests.stage('l1-s01'))$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_stage_content');
select throws_ok($$select public.get_study_path()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_study_path');
select throws_ok($$select * from public.get_ranking('people', 'week', 'sum', 10, false)$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_ranking');
select throws_ok($$select public.get_home_summary()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_home_summary');
select throws_ok($$select public.join_class_by_code('QQQQ-2Q2')$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 join_class_by_code');
select throws_ok($$select public.leave_class()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 leave_class');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('A'))$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_or_create_direct_room');
select throws_ok($$select * from public.get_my_chat_rooms()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_my_chat_rooms');
select throws_ok($$select * from public.get_public_profiles(array[tests.uid('A')])$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_public_profiles');
select throws_ok($$select public.report_message(gen_random_uuid(), 'spam', null)$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 report_message');
select throws_ok($$select public.report_user(tests.uid('A'), 'spam', null)$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 report_user');
select throws_ok($$select public.report_content(tests.word('tw01'), null, null, null, 'typo', null)$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 report_content');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/x', repeat('A', 87), repeat('b', 22), null)$$,
                 'P0001', 'ACCOUNT_BANNED', 'D-A5 save_push_subscription');
select throws_ok($$select public.consume_ai_quota()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 consume_ai_quota');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'hello')$$, 'P0001', 'ACCOUNT_BANNED',
                 'D-A5 escrever no chat (trigger)');
select is((select count(*) from public.messages), 0::bigint, 'SR-DA-36 banido não lê mensagens (RLS)');
select tests.clear_auth();
select is(tests.sys_value(format('select status::text from public.game_sessions where id = %L', tests.get('s_ban'))), 'started',
          'D-A5 partida do banido não foi encerrada nem pontuada');
select is(tests.sys_count(format('select count(*) from public.class_members where user_id = %L', tests.uid('BAN'))), 1::bigint,
          'D-A5 leave_class barrado não alterou a turma');

-- ================================================================ suspenso: só o chat é bloqueado
select tests.suspend('SUS', now() + interval '1 day');
select tests.authenticate_as('SUS');
select is((tests.play('l1-s01', 'memory', 4, 4, 0, 60, '[]') ->> 'status'), 'completed', 'D-A5 suspenso joga e pontua');
select is((public.get_home_summary() #>> '{moderation,suspended_until}') is not null, true, 'D-A5 suspenso vê a home (com suspended_until)');
select lives_ok($$select public.get_study_path()$$, 'D-A5 suspenso lê a trilha');
select lives_ok($$select * from public.get_ranking('people', 'week', 'sum', 10, false)$$, 'D-A5 suspenso vê o ranking');
select lives_ok($$select * from public.due_reviews(10)$$, 'D-A5 suspenso faz revisão');
select lives_ok($$select public.report_user(tests.uid('A'), 'spam', null)$$, 'D-A5 suspenso ainda denuncia');
select ok(public.consume_ai_quota(), 'D-A5 suspenso usa a cota do tutor');
select lives_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/sus1', repeat('A', 87), repeat('b', 22), null)$$,
                'D-A5 suspenso salva push');
select ok((select count(*) from public.get_my_chat_rooms()) >= 1, 'D-A5 suspenso continua lendo as salas');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'hello')$$, 'P0001', 'CHAT_SUSPENDED',
                 'D-A5 suspenso não escreve no chat');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('A'))$$, 'P0001', 'CHAT_SUSPENDED', 'D-A5 suspenso não abre DM');
select lives_ok($$select public.leave_class()$$, 'D-A5 suspenso sai da turma');
select is(public.join_class_by_code('QQQQ-2Q2') ->> 'status', 'joined', 'D-A5 suspenso entra em turma');
select tests.clear_auth();

-- ================================================================ ban vencido ou revogado: volta a funcionar
select tests.sys_exec(format($$insert into public.bans (user_id, kind, reason, starts_at, expires_at)
                              values (%L, 'ban', 'teste', now() - interval '2 days', now() - interval '1 day')$$, tests.uid('EXP')));
select tests.sys_exec(format($$insert into public.bans (user_id, kind, reason, revoked_at) values (%L, 'ban', 'teste', now())$$, tests.uid('REV')));
select tests.authenticate_as('EXP');
select lives_ok($$select public.get_home_summary()$$, 'D-A5 ban com expires_at passado não bloqueia');
select tests.clear_auth();
select tests.authenticate_as('REV');
select lives_ok($$select public.get_home_summary()$$, 'D-A5 ban revogado não bloqueia');
select tests.clear_auth();

-- ================================================================ banido mantém o direito de exclusão (LGPD)
select tests.authenticate_as('BAN', tests.amr_password(30));
select lives_ok($$select public.delete_my_account()$$, 'D-A5 / LGPD banido com reautenticação recente exclui a própria conta');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from public.profiles where id = %L', tests.uid('BAN'))), 0::bigint,
          'D-A5 / LGPD perfil do banido removido');
select tests.authenticate_as('A');
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 sem reautenticação recente → REAUTH_REQUIRED');
select tests.clear_auth();

select * from finish();
rollback;
