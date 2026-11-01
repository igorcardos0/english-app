-- 40 · Exclusão de conta (LGPD): delete_my_account com reautenticação (amr), efeitos por tabela,
-- anonimização, tombstone, idempotência e último admin (modelo.md §10; erros.md §2.2; SR-DA-50, 61)
-- (cadastro com/sem aceite de termos: 01_rls_profiles_classes.test.sql)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.seed_content();
  perform tests.sys_exec('delete from public.classes');
  foreach k in array array['U','V','W','ADM'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.only_admins('ADM');
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.add_member('U', 'Turma X');
  perform tests.add_member('V', 'Turma X');
  perform tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L), (%L, %L)', tests.uid('U'), tests.uid('W'), tests.uid('W'), tests.uid('U')));
  perform tests.sys_exec(format('insert into public.streak_reminders (user_id, day) values (%L, public.app_today())', tests.uid('U')));
  perform tests.sys_exec(format($q$insert into public.bans (user_id, kind, reason, expires_at, revoked_at) values (%L, 'suspension', 'antiga', now() + interval '1 day', now())$q$, tests.uid('U')));
  perform tests.sys_exec(format('insert into public.class_join_attempts (user_id) values (%L)', tests.uid('U')));
end $$;

-- U gera dados em todas as tabelas pessoais
select tests.authenticate_as('U');
select is(tests.play('l1-s01', 'memory', 4, 4, 0, 60, tests.wr_range(1, 4)) ->> 'status', 'completed', 'fixture: U joga (game_sessions, daily_stats, Leitner, conquistas)');
select lives_ok($$insert into public.messages (room_id, body) values (tests.class_room('Turma X'), 'mensagem de U')$$, 'fixture: U envia mensagem');
select tests.set('dm', public.get_or_create_direct_room(tests.uid('V'))::text);
select isnt(public.save_push_subscription('https://fcm.googleapis.com/fcm/send/u1', repeat('A', 87), repeat('b', 22), null), null, 'fixture: U salva push');
select ok(public.consume_ai_quota(), 'fixture: U usa a cota de IA');
select isnt(public.report_user(tests.uid('V'), 'spam', null), null, 'fixture: U denuncia V');
select tests.clear_auth();
select tests.authenticate_as('V');
select isnt(public.report_user(tests.uid('U'), 'harassment', null), null, 'fixture: V denuncia U');
select tests.clear_auth();

-- ================================================================ reautenticação (SR-DA-50 opção b)
select tests.authenticate_as('U');
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 sem amr → REAUTH_REQUIRED');
select tests.clear_auth();
select tests.authenticate_as('U', tests.amr_password(600));
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 amr de senha há 10 min (> 5 min) → REAUTH_REQUIRED');
select tests.clear_auth();
select tests.authenticate_as('U', jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'otp', 'timestamp', floor(extract(epoch from now()))::bigint))));
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 amr recente mas não por senha (otp) → REAUTH_REQUIRED');
select tests.clear_auth();
select tests.authenticate_as('U', jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', floor(extract(epoch from now()))::bigint::text))));
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'REAUTH_REQUIRED', 'SR-DA-50 timestamp do amr como string → REAUTH_REQUIRED');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from public.profiles where id = %L', tests.uid('U'))), 1::bigint, 'SR-DA-50 recusas não apagam nada');

select tests.authenticate_anon();
select throws_ok($$select public.delete_my_account()$$, '42501', null, 'SR-DA-02 anon não executa delete_my_account');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.1 sem sub → AUTH_REQUIRED');
select tests.clear_auth();

-- ================================================================ caminho válido
select tests.authenticate_as('U', tests.amr_password(60));
select lives_ok($$select public.delete_my_account()$$, 'SR-DA-50 amr de senha há 1 min → conta excluída');
select lives_ok($$select public.delete_my_account()$$, 'SR-DA-50 2ª chamada não falha (idempotente)');
select tests.clear_auth();

-- apagados (cascade)
select is(tests.sys_count(format('select count(*) from auth.users where id = %L', tests.uid('U'))), 0::bigint, '§10 auth.users apagado');
select results_eq(format($$select
    (select count(*) from public.profiles where id = %1$L) + (select count(*) from public.streaks where user_id = %1$L)
  + (select count(*) from public.user_stats where user_id = %1$L) + (select count(*) from public.class_members where user_id = %1$L)
  + (select count(*) from public.class_join_attempts where user_id = %1$L) + (select count(*) from public.game_sessions where user_id = %1$L)
  + (select count(*) from public.daily_stats where user_id = %1$L) + (select count(*) from public.word_progress where user_id = %1$L)
  + (select count(*) from public.stage_progress where user_id = %1$L) + (select count(*) from public.user_achievements where user_id = %1$L)
  + (select count(*) from public.chat_members where user_id = %1$L) + (select count(*) from public.bans where user_id = %1$L)
  + (select count(*) from public.push_subscriptions where user_id = %1$L) + (select count(*) from public.streak_reminders where user_id = %1$L)
  + (select count(*) from public.ai_usage where user_id = %1$L)$$, tests.uid('U')),
  $$values (0::bigint)$$, '§10 perfil, progresso, turma, push, DM, bans, lembretes e IA apagados');
select is(tests.sys_count(format('select count(*) from public.blocks where blocker_id = %1$L or blocked_id = %1$L', tests.uid('U'))), 0::bigint,
          'SR-DA-50 bloqueios apagados nos dois sentidos');
-- anonimizados (set null)
select results_eq($$select sender_id, body from public.messages where body = 'mensagem de U'$$, $$values (null::uuid, 'mensagem de U'::text)$$,
                  'SR-DA-50 messages.sender_id nulo ("usuário removido"), texto mantido até a retenção');
select is(tests.sys_value(format('select created_by::text from public.chat_rooms where id = %L', tests.get('dm'))), null, '§10 chat_rooms.created_by anonimizado');
select is(tests.sys_count(format($$select count(*) from public.reports where reporter_id is null and reported_user_id = %L$$, tests.uid('V'))), 1::bigint,
          '§10 denúncia feita por U fica sem reporter_id');
select is(tests.sys_count(format($$select count(*) from public.reports where reported_user_id is null and reporter_id = %L$$, tests.uid('V'))), 1::bigint,
          '§10 denúncia contra U fica sem reported_user_id');
-- tombstone e auditoria
select results_eq(format($$select count(*), bool_and(deleted_at = now()) from private.deleted_accounts where user_id = %L$$, tests.uid('U')),
                  $$values (1::bigint, true)$$, 'SR-DA-61 tombstone com user_id e deleted_at');
select set_eq($$select column_name::text from information_schema.columns where table_schema = 'private' and table_name = 'deleted_accounts'$$,
              array['user_id', 'deleted_at'], 'SR-DA-61 tombstone sem colunas além de user_id e deleted_at');
select results_eq(format($$select count(*), bool_and(actor_id = %1$L and target_type = 'user' and details = '{}'::jsonb)
                            from public.audit_log where action = 'account_deleted' and target_id = %1$L::text$$, tests.uid('U')),
                  $$values (1::bigint, true)$$, '§10 1 linha account_deleted (actor = target = U, sem dados pessoais)');
-- JWT ainda válido depois da exclusão
select tests.authenticate_as('U', tests.amr_password(60));
select throws_ok($$select public.get_home_summary()$$, 'P0001', 'AUTH_REQUIRED', 'SR-DA-21 JWT de conta excluída: get_home_summary → AUTH_REQUIRED');
select is((select count(*) from public.profiles), 0::bigint, 'SR-DA-21 JWT de conta excluída não lê perfil');
-- SR-DA-21/55: JWT ainda válido de conta excluída deve ser recusado com código estável (P0001), sem vazar
-- nomes de tabela/constraint (hoje cai em 23503 foreign_key_violation)
select throws_ok($$select public.start_game_session(tests.stage('l1-s01'), 'memory', 'stage')$$, 'P0001', null,
                 'SR-DA-21/55 conta excluída: start_game_session recusa com código estável (P0001)');
select throws_ok($$select public.join_class_by_code('XRAY-2B3')$$, 'P0001', null, 'SR-DA-21/55 conta excluída: join_class_by_code recusa com código estável (P0001)');
select throws_ok($$select public.consume_ai_quota()$$, 'P0001', null, 'SR-DA-21/55 conta excluída: consume_ai_quota recusa com código estável (P0001)');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'ainda aqui')$$, 'P0001', null,
                 'SR-DA-21/55 conta excluída: insert em messages recusa com código estável (P0001)');
select throws_ok($$select public.report_content(tests.word('tw01'), null, null, null, 'typo', null)$$, 'P0001', null,
                 'SR-DA-21/55 conta excluída: report_content recusa com código estável (P0001)');
select tests.clear_auth();

-- ================================================================ último admin protegido
select tests.authenticate_as('ADM', tests.amr_password(30));
select throws_ok($$select public.delete_my_account()$$, 'P0001', 'LAST_ADMIN', 'erros §2.2 último admin não exclui a própria conta → LAST_ADMIN');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from public.profiles where id = %L', tests.uid('ADM'))), 1::bigint, 'erros §2.2 nada é apagado (LAST_ADMIN)');
select tests.make_admin('W');
select tests.authenticate_as('ADM', tests.amr_password(30));
select lives_ok($$select public.delete_my_account()$$, '§10 admin com outro admin ativo pode excluir a conta');
select tests.clear_auth();

select * from finish();
rollback;
