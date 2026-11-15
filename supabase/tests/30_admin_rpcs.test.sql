-- 30 · RPCs admin_*: aluno → FORBIDDEN sem efeito; admin → efeito + exatamente 1 linha de auditoria com
-- actor/target e sem texto de mensagem/e-mail; salvaguardas LAST_ADMIN, TARGET_IS_SELF, TARGET_IS_ADMIN
-- (modelo.md §8; erros.md §2.2; gamificacao.md G-34; SR-DA-17, 18, 19, 28, 39, 41, 42, 47)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.seed_content();
  perform tests.sys_exec('delete from public.classes');
  foreach k in array array['ADM','ADM2','A','B','C','D','S','ANOM','FAST','OK'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.only_admins('ADM', 'ADM2');
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.create_class('Turma Y', 'YANK-4C5');
  perform tests.add_member('A', 'Turma X');
  perform tests.add_member('B', 'Turma X');
  perform tests.set('msg', tests.put_message(tests.class_room('Turma X'), 'B', 'texto secreto da mensagem')::text);
end $$;

-- nº de linhas de auditoria de uma ação/alvo feitas por um admin
create function tests.audit_n(p_action text, p_target text, p_actor text default 'ADM')
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.audit_log a where a.action = p_action and a.target_id is not distinct from p_target and a.actor_id = tests.uid(p_actor);
$$;
grant execute on function tests.audit_n(text, text, text) to authenticated;

-- ================================================================ SR-DA-17: toda admin_* como aluno → FORBIDDEN, sem efeito
select is((select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\_%'), 19::bigint, '§8 19 RPCs admin_*');
-- auditoria contada só dos atores deste arquivo: o E2E em paralelo grava auditoria no mesmo banco local
create function tests.audit_mine() returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.audit_log a where a.actor_id in (select u.id from tests.users u);
$$;
grant execute on function tests.audit_mine() to authenticated;
select tests.set('audit_total', tests.audit_mine()::text);
select tests.authenticate_as('A');
select throws_ok(format('select %s(%s)', p.oid::regproc,
                        (select string_agg('null::' || format_type(t, null), ', ' order by o) from unnest(p.proargtypes::oid[]) with ordinality u(t, o))),
                 'P0001', 'FORBIDDEN', 'SR-DA-17 ' || p.proname || ' como aluno → FORBIDDEN')
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\_%' order by p.proname;
select tests.clear_auth();
select is(tests.audit_mine()::text, tests.get('audit_total'), 'SR-DA-17 nenhuma linha de auditoria/efeito após as recusas');
select tests.authenticate_anon();
select throws_ok(format('select %s(%s)', p.oid::regproc,
                        (select string_agg('null::' || format_type(t, null), ', ' order by o) from unnest(p.proargtypes::oid[]) with ordinality u(t, o))),
                 '42501', null, 'SR-DA-02 ' || p.proname || ' como anon → 42501')
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\_%' order by p.proname;
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.admin_ban_user(gen_random_uuid(), 'x')$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.1 admin_* sem sub → AUTH_REQUIRED');
select tests.clear_auth();

select tests.authenticate_as('ADM');
-- ================================================================ admin_set_role
select lives_ok($$select public.admin_set_role(tests.uid('C'), 'admin')$$, 'admin_set_role promove C');
select is(tests.sys_value(format('select role::text from public.profiles where id = %L', tests.uid('C'))), 'admin', 'admin_set_role efeito: C é admin');
select is(tests.audit_n('user.set_role', tests.uid('C')::text), 1::bigint, 'SR-DA-18 admin_set_role → 1 linha (user.set_role, actor = admin, target = C)');
select lives_ok($$select public.admin_set_role(tests.uid('C'), 'student')$$, 'admin_set_role rebaixa C');
select lives_ok($$select public.admin_set_role(tests.uid('C'), 'student')$$, 'admin_set_role mesmo papel → no-op');
select is(tests.audit_n('user.set_role', tests.uid('C')::text), 2::bigint, 'admin_set_role no-op não audita');
select throws_ok($$select public.admin_set_role(auth.uid(), 'student')$$, 'P0001', 'TARGET_IS_SELF', 'SR-DA-19 admin muda o próprio papel → TARGET_IS_SELF');
select throws_ok($$select public.admin_set_role(gen_random_uuid(), 'admin')$$, 'P0001', 'NOT_FOUND', 'admin_set_role alvo inexistente → NOT_FOUND');
select throws_ok($$select public.admin_set_role(null, 'admin')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_set_role nulo → INVALID_ARGUMENT');
select lives_ok($$select public.admin_set_role(tests.uid('ADM2'), 'student')$$, 'SR-DA-19 com 2 admins, um rebaixa o outro');
select tests.clear_auth();
select is(tests.sys_count($$select count(*) from public.profiles where role = 'admin'$$), 1::bigint, 'SR-DA-19 resta 1 admin');
select tests.authenticate_as('ADM');
select throws_ok($$select public.admin_set_role(auth.uid(), 'student')$$, 'P0001', 'TARGET_IS_SELF', 'SR-DA-19 único admin não rebaixa a si (contagem de admins inalterada)');
select throws_ok($$select public.admin_delete_user(auth.uid())$$, 'P0001', 'LAST_ADMIN', 'erros §2.2 admin_delete_user do último admin → LAST_ADMIN');
select tests.clear_auth();
select is(tests.sys_count($$select count(*) from public.profiles where role = 'admin'$$), 1::bigint, 'SR-DA-19 continua 1 admin');
select tests.make_admin('ADM2');
select tests.authenticate_as('ADM');

-- ================================================================ admin_move_users
select is(public.admin_move_users(array[tests.uid('A'), tests.uid('C'), tests.uid('A')], tests.class_id('Turma Y')), 2, 'admin_move_users devolve quantos mudaram (duplicata ignorada)');
select set_eq($$select user_id from public.class_members where class_id = tests.class_id('Turma Y')$$, array[tests.uid('A'), tests.uid('C')], 'admin_move_users efeito');
select results_eq($$select tests.audit_n('user.move_class', tests.uid('A')::text), tests.audit_n('user.move_class', tests.uid('C')::text)$$,
                  $$values (1::bigint, 1::bigint)$$, 'SR-DA-18 admin_move_users → 1 linha por aluno movido');
select is(public.admin_move_users(array[tests.uid('C')], null), 1, 'admin_move_users com turma nula remove da turma');
select throws_ok($$select public.admin_move_users(array[]::uuid[], null)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_move_users lista vazia → INVALID_ARGUMENT');
select throws_ok($$select public.admin_move_users((select array_agg(gen_random_uuid()) from generate_series(1, 201)), null)$$, 'P0001', 'INVALID_ARGUMENT',
                 'admin_move_users > 200 → INVALID_ARGUMENT');
select throws_ok($$select public.admin_move_users(array[tests.uid('A')], gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_move_users turma inexistente → NOT_FOUND');
select throws_ok($$select public.admin_move_users(array[gen_random_uuid()], null)$$, 'P0001', 'NOT_FOUND', 'admin_move_users aluno inexistente → NOT_FOUND');

-- ================================================================ suspensão
select lives_ok($$select public.admin_suspend_user(tests.uid('S'), now() + interval '3 days', 'flood no chat')$$, 'admin_suspend_user');
select results_eq($$select suspended_until = now() + interval '3 days' from public.profiles where id = tests.uid('S')$$, $$values (true)$$,
                  'admin_suspend_user espelha profiles.suspended_until');
select is((select count(*) from public.bans where user_id = tests.uid('S') and kind = 'suspension' and revoked_at is null), 1::bigint, 'admin_suspend_user grava bans(suspension)');
select is(tests.audit_n('user.suspend', tests.uid('S')::text), 1::bigint, 'SR-DA-18 admin_suspend_user → 1 linha');
select throws_ok($$select public.admin_suspend_user(auth.uid(), now() + interval '1 day', 'x')$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-19 suspender a si → recusado (INVALID_ARGUMENT)');
select throws_ok($$select public.admin_suspend_user(tests.uid('ADM2'), now() + interval '1 day', 'x')$$, 'P0001', 'TARGET_IS_ADMIN', 'SR-DA-19 suspender outro admin → TARGET_IS_ADMIN');
select throws_ok($$select public.admin_suspend_user(tests.uid('S'), now() - interval '1 day', 'x')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_suspend_user no passado → INVALID_ARGUMENT');
select throws_ok($$select public.admin_suspend_user(tests.uid('S'), now() + interval '366 days', 'x')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_suspend_user > 365 dias → INVALID_ARGUMENT');
select throws_ok($$select public.admin_suspend_user(gen_random_uuid(), now() + interval '1 day', 'x')$$, 'P0001', 'NOT_FOUND', 'admin_suspend_user inexistente → NOT_FOUND');
select lives_ok($$select public.admin_lift_suspension(tests.uid('S'))$$, 'admin_lift_suspension');
select results_eq($$select (select suspended_until from public.profiles where id = tests.uid('S')) is null,
                          (select count(*) from public.bans where user_id = tests.uid('S') and revoked_at is null)$$, $$values (true, 0::bigint)$$,
                  'admin_lift_suspension efeito: suspended_until nulo e suspensão revogada');
select is(tests.audit_n('user.lift_suspension', tests.uid('S')::text), 1::bigint, 'SR-DA-18 admin_lift_suspension → 1 linha');
select throws_ok($$select public.admin_lift_suspension(gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_lift_suspension inexistente → NOT_FOUND');

-- ================================================================ ban
select lives_ok($$select public.admin_ban_user(tests.uid('B'), 'golpe')$$, 'admin_ban_user');
select is((select count(*) from public.bans where user_id = tests.uid('B') and kind = 'ban' and revoked_at is null and expires_at is null), 1::bigint, 'admin_ban_user efeito: ban permanente');
select lives_ok($$select public.admin_ban_user(tests.uid('B'), 'golpe')$$, 'admin_ban_user idempotente');
select is(tests.audit_n('user.ban', tests.uid('B')::text), 1::bigint, 'SR-DA-18 admin_ban_user → exatamente 1 linha (2ª chamada não audita)');
select throws_ok($$select public.admin_ban_user(auth.uid(), 'x')$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-19 admin bane a si → recusado (INVALID_ARGUMENT)');
select throws_ok($$select public.admin_ban_user(tests.uid('ADM2'), 'x')$$, 'P0001', 'TARGET_IS_ADMIN', 'SR-DA-19 admin bane outro admin → TARGET_IS_ADMIN');
select throws_ok($$select public.admin_ban_user(tests.uid('C'), '   ')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_ban_user sem motivo → INVALID_ARGUMENT');
select throws_ok($$select public.admin_ban_user(gen_random_uuid(), 'x')$$, 'P0001', 'NOT_FOUND', 'admin_ban_user inexistente → NOT_FOUND');
select tests.clear_auth();
select tests.authenticate_as('B');
select is((select count(*) from public.messages), 0::bigint, 'SR-DA-21 ban vale na hora com o JWT já emitido (não lê mensagens)');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_unban_user(tests.uid('B'))$$, 'admin_unban_user');
select lives_ok($$select public.admin_unban_user(tests.uid('B'))$$, 'admin_unban_user idempotente');
select is(tests.audit_n('user.unban', tests.uid('B')::text), 1::bigint, 'SR-DA-18 admin_unban_user → 1 linha');
select throws_ok($$select public.admin_unban_user(gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_unban_user inexistente → NOT_FOUND');
select tests.clear_auth();
select tests.authenticate_as('B');
select ok((select count(*) from public.messages) > 0, 'SR-DA-21 após unban volta a ler');
select tests.clear_auth();
select tests.authenticate_as('ADM');

-- ================================================================ admin_list_users (leitura, sem auditoria)
select tests.set('audit_before_reads', tests.audit_mine()::text);
select is((select count(*) from public.admin_list_users(null, 100, 0)), least(100, tests.sys_count('select count(*) from public.profiles')), 'admin_list_users lista pessoas');
select results_eq($$select id, email, banned from public.admin_list_users('Teste OK', 10, 0)$$, $$select tests.uid('OK'), tests.email('OK'), false$$,
                  'admin_list_users busca por nome e devolve e-mail de auth.users');
select is((select id from public.admin_list_users(tests.email('A'), 10, 0)), tests.uid('A'), 'admin_list_users busca por e-mail');
select is((select count(*) from public.admin_list_users('%', 10, 0)), 0::bigint, 'admin_list_users escapa curingas do ilike');
select throws_ok($$select * from public.admin_list_users(null, 0, 0)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_list_users p_limit 0 → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(null, 10, -1)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_list_users offset negativo → INVALID_ARGUMENT');

-- ================================================================ admin_list_classes (único leitor de invite_code)
select results_eq($$select name, invite_code, members from public.admin_list_classes() order by name$$,
                  $$values ('Turma X'::text, 'XRAY-2B3'::text, 1), ('Turma Y'::text, 'YANK-4C5'::text, 1)$$, 'SR-DA-41 admin_list_classes devolve invite_code e membros');

-- ================================================================ admin_list_xp_anomalies (SR-DA-28)
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.daily_stats (user_id, day, xp) select %L, public.app_today() - n, 600 from generate_series(0, 4) n$$, tests.uid('ANOM')));
select tests.sys_exec(format($$insert into public.daily_stats (user_id, day, xp) select %L, public.app_today() - n, 600 from generate_series(0, 3) n$$, tests.uid('OK')));
select tests.sys_exec(format($$insert into public.game_sessions (user_id, stage_id, mode, game_type, status, started_at, completed_at, items, correct, wrong, xp_awarded, duration_seconds, local_day)
                               select %L, null, 'review', 'quick_quiz', 'completed', now() - interval '2 hours', now() - interval '2 hours', 10, 10, 0, 25, 10, public.app_today()
                                 from generate_series(1, 10)$$, tests.uid('FAST')));
select tests.authenticate_as('ADM');
select results_eq($$select user_id, reason, days_at_cap from public.admin_list_xp_anomalies(7) where user_id in (tests.uid('ANOM'), tests.uid('OK'))$$,
                  $$select tests.uid('ANOM'), 'daily_cap'::text, 5$$, 'SR-DA-28 teto em 5 dos últimos 7 dias → listado (4 dias não)');
select results_eq($$select reason, completed_games, median_time_ratio from public.admin_list_xp_anomalies(7) where user_id = tests.uid('FAST')$$,
                  $$values ('fast_sessions'::text, 10, 1.00::numeric)$$, 'SR-DA-28 ≥ 10 partidas com mediana < 1,1 × mínimo → fast_sessions');
select throws_ok($$select * from public.admin_list_xp_anomalies(0)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_list_xp_anomalies(0) → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_xp_anomalies(91)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_list_xp_anomalies(91) → INVALID_ARGUMENT');
select tests.clear_auth();
select is(tests.audit_mine()::text, tests.get('audit_before_reads'), '§8 leituras admin (list_users/classes/xp_anomalies) não auditam');
select tests.authenticate_as('ADM');

-- ================================================================ mensagens (SR-DA-18/39; item B)
select lives_ok($$select public.admin_delete_message(tests.get('msg')::uuid, 'ofensa')$$, 'admin_delete_message');
select results_eq($$select original_body, reason, deleted_by from public.moderated_messages where message_id = tests.get('msg')::uuid$$,
                  $$select 'texto secreto da mensagem'::text, 'ofensa'::text, auth.uid()$$, 'item B texto original guardado em moderated_messages');
select is(tests.audit_n('message.delete', tests.get('msg')), 1::bigint, 'SR-DA-18 admin_delete_message → 1 linha');
select is(tests.sys_value(format($$select details::text from public.audit_log where action = 'message.delete' and target_id = %L$$, tests.get('msg'))),
          jsonb_build_object('room_id', tests.class_room('Turma X'), 'sender_id', tests.uid('B'), 'has_reason', true)::text,
          'SR-DA-18/39 auditoria de message.delete só com ids (sem texto)');
select lives_ok($$select public.admin_delete_message(tests.get('msg')::uuid, null)$$, 'admin_delete_message idempotente');
select is(tests.audit_n('message.delete', tests.get('msg')), 1::bigint, 'admin_delete_message 2ª chamada não audita');
select throws_ok($$select public.admin_delete_message(tests.get('msg')::uuid, repeat('m', 201))$$, 'P0001', 'INVALID_ARGUMENT', 'admin_delete_message motivo > 200 → INVALID_ARGUMENT');
select throws_ok($$select public.admin_delete_message(gen_random_uuid(), null)$$, 'P0001', 'NOT_FOUND', 'admin_delete_message inexistente → NOT_FOUND');
select tests.clear_auth();
select tests.authenticate_as('B');
select results_eq($$select body, deleted_at is not null from public.messages where id = tests.get('msg')::uuid$$, $$values (''::text, true)$$,
                  'SR-DA-39 membro da sala lê body = '''' e deleted_at preenchido');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_restore_message(tests.get('msg')::uuid)$$, 'admin_restore_message');
select is(tests.audit_n('message.restore', tests.get('msg')), 1::bigint, 'SR-DA-18 admin_restore_message → 1 linha');
select is((select count(*) from public.moderated_messages where message_id = tests.get('msg')::uuid), 0::bigint, 'item B restauração apaga a cópia');
select throws_ok($$select public.admin_restore_message(gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_restore_message inexistente → NOT_FOUND');
select lives_ok($$select public.admin_restore_message(tests.get('msg')::uuid)$$, 'admin_restore_message de mensagem ativa → no-op');
select tests.clear_auth();
select tests.authenticate_as('B');
select is((select body from public.messages where id = tests.get('msg')::uuid), 'texto secreto da mensagem', 'item B restauração volta o texto para o membro');
select tests.clear_auth();
select is(tests.sys_count($$select count(*) from public.audit_log where details::text like '%texto secreto%'$$), 0::bigint, 'SR-DA-18 nenhum texto de mensagem em audit_log');

-- ================================================================ denúncias
select tests.authenticate_as('A');
select tests.set('rep', public.report_user(tests.uid('C'), 'spam', null)::text);
select tests.set('crep', public.report_content(tests.word('tw01'), null, null, null, 'typo', null)::text);
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_resolve_report(tests.get('rep')::uuid, 'resolved', 'avisado')$$, 'admin_resolve_report');
select results_eq($$select status::text, resolved_by, resolved_at is not null, resolution_note from public.reports where id = tests.get('rep')::uuid$$,
                  $$select 'resolved'::text, auth.uid(), true, 'avisado'::text$$, 'admin_resolve_report efeito');
select is(tests.audit_n('report.resolve', tests.get('rep')), 1::bigint, 'SR-DA-18 admin_resolve_report → 1 linha');
select lives_ok($$select public.admin_resolve_report(tests.get('rep')::uuid, 'open', null)$$, 'admin_resolve_report reabre (open)');
select results_eq($$select status::text, resolved_at is null, resolved_by is null from public.reports where id = tests.get('rep')::uuid$$,
                  $$values ('open'::text, true, true)$$, 'admin_resolve_report open desfaz a resolução');
select throws_ok($$select public.admin_resolve_report(gen_random_uuid(), 'resolved', null)$$, 'P0001', 'NOT_FOUND', 'admin_resolve_report inexistente → NOT_FOUND');
select throws_ok($$select public.admin_resolve_report(tests.get('rep')::uuid, 'resolved', repeat('n', 1001))$$, 'P0001', 'INVALID_ARGUMENT', 'admin_resolve_report nota > 1000 → INVALID_ARGUMENT');
select lives_ok($$select public.admin_resolve_content_report(tests.get('crep')::uuid, 'dismissed', null)$$, 'admin_resolve_content_report');
select results_eq($$select status::text, resolved_by from public.content_reports where id = tests.get('crep')::uuid$$, $$select 'dismissed'::text, auth.uid()$$,
                  'admin_resolve_content_report efeito');
select is(tests.audit_n('content_report.resolve', tests.get('crep')), 1::bigint, 'SR-DA-18 admin_resolve_content_report → 1 linha');
select throws_ok($$select public.admin_resolve_content_report(gen_random_uuid(), 'resolved', null)$$, 'P0001', 'NOT_FOUND', 'admin_resolve_content_report inexistente → NOT_FOUND');
select throws_ok($$select public.admin_resolve_content_report(null, 'resolved', null)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_resolve_content_report nulo → INVALID_ARGUMENT');

-- ================================================================ turmas
select tests.set('nc', public.admin_create_class('  Turma   Nova ', 'rocket', 'gray')::text);
select results_eq($$select tests.get('nc')::jsonb ->> 'name', tests.get('nc')::jsonb ->> 'invite_code' ~ '^[A-HJ-NP-Z]{4}-[2-9][A-HJ-NP-Z][2-9]$', (tests.get('nc')::jsonb ->> 'members')::int$$,
                  $$values ('Turma Nova'::text, true, 0)$$, 'admin_create_class: nome aparado, código gerado (SR-DA-42), 0 membros');
select is((select count(*) from public.chat_rooms where class_id = (tests.get('nc')::jsonb ->> 'id')::uuid), 1::bigint, '§5.2 sala de chat da turma criada pelo trigger');
select is(tests.audit_n('class.create', tests.get('nc')::jsonb ->> 'id'), 1::bigint, 'SR-DA-18 admin_create_class → 1 linha');
select throws_ok($$select public.admin_create_class('turma nova', 'lightning', 'full')$$, 'P0001', 'CLASS_NAME_TAKEN', 'admin_create_class nome repetido (sem caixa) → CLASS_NAME_TAKEN');
select throws_ok($$select public.admin_create_class('T', 'lightning', 'full')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_create_class nome de 1 caractere → INVALID_ARGUMENT');
select throws_ok($$select public.admin_create_class('Turma Z', 'unicorn', 'full')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_create_class emblema inválido → INVALID_ARGUMENT');
select is(public.admin_update_class((tests.get('nc')::jsonb ->> 'id')::uuid, 'Turma Renomeada', null, 'navy') ->> 'emblem_symbol', 'rocket',
          'admin_update_class: null mantém o emblema');
select is(tests.audit_n('class.update', tests.get('nc')::jsonb ->> 'id'), 1::bigint, 'SR-DA-18 admin_update_class → 1 linha');
select throws_ok($$select public.admin_update_class((tests.get('nc')::jsonb ->> 'id')::uuid, 'TURMA X', null, null)$$, 'P0001', 'CLASS_NAME_TAKEN', 'admin_update_class nome de outra turma → CLASS_NAME_TAKEN');
select throws_ok($$select public.admin_update_class((tests.get('nc')::jsonb ->> 'id')::uuid, null, null, 'pink')$$, 'P0001', 'INVALID_ARGUMENT', 'admin_update_class cor inválida → INVALID_ARGUMENT');
select throws_ok($$select public.admin_update_class(gen_random_uuid(), 'Qualquer', null, null)$$, 'P0001', 'NOT_FOUND', 'admin_update_class inexistente → NOT_FOUND');
select tests.set('newcode', public.admin_regenerate_invite_code(tests.class_id('Turma X')));
select isnt(tests.get('newcode'), 'XRAY-2B3', 'admin_regenerate_invite_code gera código novo');
select is(tests.audit_n('class.regenerate_code', tests.class_id('Turma X')::text), 1::bigint, 'SR-DA-18 admin_regenerate_invite_code → 1 linha');
select is(tests.sys_value($$select details::text from public.audit_log where action = 'class.regenerate_code'$$), '{}', 'SR-DA-18 auditoria não grava o código');
select throws_ok($$select public.admin_regenerate_invite_code(gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_regenerate_invite_code inexistente → NOT_FOUND');
select tests.clear_auth();
select tests.authenticate_as('D');
select is(public.join_class_by_code('XRAY-2B3') ->> 'status', 'invalid_code', 'SR-DA-42 código antigo deixa de valer na hora');
select is(public.join_class_by_code(tests.get('newcode')) ->> 'status', 'joined', 'SR-DA-42 código novo funciona');
select tests.clear_auth();
select tests.authenticate_as('ADM');

-- ================================================================ admin_set_published
select lives_ok($$select public.admin_set_published('word', tests.word('tw02'), false)$$, 'admin_set_published despublica palavra');
select is(tests.audit_n('words.update', tests.word('tw02')::text), 1::bigint, 'SR-DA-18 admin_set_published → 1 linha (trigger de conteúdo)');
select throws_ok($$select public.admin_set_published('game', tests.word('tw02'), false)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_set_published entidade inválida → INVALID_ARGUMENT');
select throws_ok($$select public.admin_set_published('sentence', gen_random_uuid(), true)$$, 'P0001', 'NOT_FOUND', 'admin_set_published inexistente → NOT_FOUND');

-- ================================================================ admin_update_settings (G-34; SR-DA-47)
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 50}')$$, 'P0001', 'SETTINGS_INVALID', 'G-34 xp_daily_cap 50 → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 2500}')$$, 'P0001', 'SETTINGS_INVALID', 'G-34 xp_daily_cap 2500 → SETTINGS_INVALID');
select is(public.admin_update_settings('{"xp_daily_cap": 1500}') ->> 'xp_daily_cap', '1500', 'G-34 xp_daily_cap 1500 aceito');
select is(tests.audit_n('settings.update', '1'), 1::bigint, 'SR-DA-18 admin_update_settings → 1 linha');
select throws_ok($$select public.admin_update_settings('{"segredo": 1}')$$, 'P0001', 'SETTINGS_INVALID', 'admin_update_settings chave desconhecida → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": "600"}')$$, 'P0001', 'SETTINGS_INVALID', 'admin_update_settings tipo errado → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 600.5}')$$, 'P0001', 'SETTINGS_INVALID', 'admin_update_settings número não inteiro → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"chat_max_per_minute": 0}')$$, 'P0001', 'SETTINGS_INVALID', 'SR-DA-47 limite do chat 0/min → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"chat_max_per_minute": 1000}')$$, 'P0001', 'SETTINGS_INVALID', 'SR-DA-47 limite do chat 1000/min → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"ai_daily_limit": 201}')$$, 'P0001', 'SETTINGS_INVALID', 'item M ai_daily_limit 201 → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"season_end": "2020-01-01"}')$$, 'P0001', 'SETTINGS_INVALID', 'gamificacao §1 season_end ≤ season_start → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{}')$$, 'P0001', 'SETTINGS_INVALID', 'admin_update_settings patch vazio → SETTINGS_INVALID');
select throws_ok($$select public.admin_update_settings('{"default_daily_goal_minutes": 7}')$$, 'P0001', 'SETTINGS_INVALID', 'gamificacao §1 meta 7 → SETTINGS_INVALID');
select is(tests.audit_n('settings.update', '1'), 1::bigint, 'admin_update_settings recusado não audita');
select tests.clear_auth();

-- ================================================================ admin_delete_user
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_delete_user(tests.uid('D'))$$, 'admin_delete_user');
select is(tests.audit_n('user.delete', tests.uid('D')::text), 1::bigint, 'SR-DA-18 admin_delete_user → 1 linha (user.delete)');
select throws_ok($$select public.admin_delete_user(gen_random_uuid())$$, 'P0001', 'NOT_FOUND', 'admin_delete_user inexistente → NOT_FOUND');
select throws_ok($$select public.admin_delete_user(null)$$, 'P0001', 'INVALID_ARGUMENT', 'admin_delete_user nulo → INVALID_ARGUMENT');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from auth.users where id = %L', tests.uid('D'))), 0::bigint, 'admin_delete_user apaga auth.users');
select is(tests.sys_count(format('select count(*) from private.deleted_accounts where user_id = %L', tests.uid('D'))), 1::bigint, '§10 admin_delete_user grava tombstone');

-- ================================================================ privacidade da auditoria
select is(tests.sys_count($$select count(*) from public.audit_log where details::text ~* '@bitenglish\.test'$$), 0::bigint, 'SR-DA-18 nenhum e-mail em audit_log.details');
select is_empty($$select column_name from information_schema.columns where table_schema = 'public' and table_name = 'audit_log' and column_name in ('email','body')$$,
                'SR-DA-18 audit_log sem coluna email/body');

select * from finish();
rollback;
