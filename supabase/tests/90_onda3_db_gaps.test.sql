-- 90 · Lacunas do banco da Onda 3 (O3-DA-03.1; migration 20261101130000_onda3_db_gaps.sql):
--   A service_role sem privilégio de tabela/sequência · B record_push_results · C p_reason na auditoria admin
--   D chat_reads / mark_room_read / get_my_chat_rooms (prévia, não lidas) · E messages.client_id (reenvio no-op)
--   F search_public_profiles · G get_public_profile · H admin_list_users (filtros, ordem, id, total_count)
-- Nunca depende de contagem global: o E2E grava no mesmo banco local em paralelo; tudo é filtrado pelos ids deste arquivo.
begin;
\ir _helpers/helpers.psql
select * from no_plan();

-- ---------------------------------------------------------------- helpers deste arquivo (somem no rollback)
create function tests.push_sub(p_key text, p_fail integer default 0)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v uuid;
begin
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, failure_count)
  values (tests.uid(p_key), 'https://fcm.googleapis.com/fcm/send/t90-' || gen_random_uuid(), repeat('A', 87), repeat('b', 22), p_fail)
  returning id into v;
  return v;
end;
$$;

-- estado de uma inscrição: '<failure_count>:<tem last_success_at>' ou 'gone'
create function tests.push_state(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select ps.failure_count::text || ':' || (ps.last_success_at is not null)::text
                     from public.push_subscriptions ps where ps.id = p_id), 'gone');
$$;

-- details das linhas de auditoria de uma ação/alvo feitas pelos usuários deste arquivo (ordem de gravação)
create function tests.audit_details(p_action text, p_target text)
returns jsonb[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(a.details order by a.id), '{}'::jsonb[])
    from public.audit_log a
   where a.action = p_action and a.target_id is not distinct from p_target
     and a.actor_id in (select u.id from tests.users u);
$$;

create function tests.audit_mine90()
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.audit_log a where a.actor_id in (select u.id from tests.users u);
$$;

-- n mensagens sintéticas (sem o trigger de moderação) a partir de p_first, de p_step em p_step
create function tests.put_messages(p_room uuid, p_sender_key text, p_n integer, p_first timestamptz, p_step interval default interval '1 second')
returns void language plpgsql security definer set search_path = '' as $$
begin
  alter table public.messages disable trigger messages_before_insert;
  insert into public.messages (room_id, sender_id, body, created_at)
  select p_room, case when p_sender_key is null then null else tests.uid(p_sender_key) end, 'msg ' || g, p_first + (g - 1) * p_step
    from generate_series(1, p_n) g;
  alter table public.messages enable trigger messages_before_insert;
end;
$$;

-- INSERT sem o trigger de moderação, com client_id (simula o 2º reenvio de uma corrida que passou do EXISTS)
create function tests.raw_message(p_room uuid, p_sender uuid, p_body text, p_client_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  alter table public.messages disable trigger messages_before_insert;
  insert into public.messages (room_id, sender_id, body, client_id) values (p_room, p_sender, p_body, p_client_id);
  alter table public.messages enable trigger messages_before_insert;
end;
$$;

create function tests.room_row(p_room uuid)
returns table (last_message_at timestamptz, last_message_preview text, last_message_sender_id uuid, unread_count integer)
language sql stable set search_path = '' as $$
  select r.last_message_at, r.last_message_preview, r.last_message_sender_id, r.unread_count
    from public.get_my_chat_rooms() r where r.room_id = p_room;
$$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

do $$
declare k text;
begin
  perform tests.seed_content();
  foreach k in array array['ADM','ADM2','A','B','C','D','E','W','P',
                           'R1','R2','R3','RB','K1','K2','SUS','BAN','E1','E2','E3','G0','G1','G2','GB'] loop
    perform tests.create_user(k);
  end loop;
  perform tests.create_user('F0', 'Qzvea Zero');
  perform tests.create_user('F1', 'Qzvea Um');
  perform tests.create_user('F2', 'Bia Qzvéa');
  perform tests.create_user('F3', 'Qzvéa Tres');
  perform tests.create_user('F4', 'Qzvea Quatro');
  perform tests.create_user('F5', 'Qzvea Cinco');
  perform tests.create_user('F6', 'Cqzvea_6');
  perform tests.create_user('H1', 'Hqx Alfa');
  perform tests.create_user('H2', 'Hqx Beta');
  perform tests.create_user('H3', 'Hqx Gama');
  perform tests.create_user('H4', 'Hqx Delta');
  perform tests.create_user('H5', 'Hqx Eps');
  perform tests.only_admins('ADM', 'ADM2', 'H4');
  perform tests.create_class('Turma X90', 'XRAY-9B9');
  perform tests.create_class('Turma Y90', 'YANK-9C9');
  perform tests.create_class('Turma R90', 'RRRR-9R9');
  perform tests.create_class('Turma K90', 'KKKK-9K9');
  perform tests.create_class('Turma E90', 'EEEE-9E9');
  perform tests.create_class('Turma G90', 'GGGG-9G9');
  perform tests.create_class('Turma H90', 'HHHH-9H9');
  perform tests.add_member('A', 'Turma X90');
  perform tests.add_member('R1', 'Turma R90');
  perform tests.add_member('R2', 'Turma R90');
  perform tests.add_member('K1', 'Turma K90');
  perform tests.add_member('K2', 'Turma K90');
  perform tests.add_member('E1', 'Turma E90');
  perform tests.add_member('E2', 'Turma E90');
  perform tests.add_member('E3', 'Turma E90');
  perform tests.add_member('G1', 'Turma G90');
  perform tests.add_member('H1', 'Turma H90');
  perform tests.add_member('H3', 'Turma H90');
end $$;

-- ================================================================ A) service_role sem privilégio de tabela/sequência em public
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')
                   and (has_table_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
                        or has_any_column_privilege('service_role', c.oid, 'SELECT,INSERT,UPDATE,REFERENCES'))$$,
                'A service_role sem privilégio em tabela/coluna de public');
select is_empty($$select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S'
                   and case when c.relkind = 'S' then has_sequence_privilege('service_role', c.oid, 'USAGE,SELECT,UPDATE') else false end$$,
                'A service_role sem privilégio em sequência de public');
select is_empty($$select table_name, privilege_type from information_schema.role_table_grants
                   where grantee = 'service_role' and table_schema = 'public'$$,
                'A information_schema: nenhuma tabela de public concedida a service_role (nem REFERENCES/TRIGGER/TRUNCATE)');
select is_empty($$select a::text from pg_default_acl d, unnest(d.defaclacl) a
                   where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 'public'::regnamespace
                     and a::text like 'service_role=%'$$,
                'A default ACL de postgres em public sem service_role (tabelas e sequências futuras nascem fechadas)');
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                 and has_function_privilege('service_role', p.oid, 'EXECUTE')$$,
              array['award_weekly_class_champions','claim_streak_reminder_targets','purge_expired_data','record_push_results'],
              'A service_role executa exatamente as 4 funções de serviço');

-- ================================================================ B) record_push_results
select tests.set('s_ok',    tests.push_sub('P', 3)::text);
select tests.set('s_fail',  tests.push_sub('P', 0)::text);
select tests.set('s_fail4', tests.push_sub('P', 4)::text);
select tests.set('s_gone',  tests.push_sub('P', 0)::text);
select tests.set('s_prec1', tests.push_sub('P', 0)::text);
select tests.set('s_prec2', tests.push_sub('P', 1)::text);
select tests.set('s_keep',  tests.push_sub('P', 2)::text);

select tests.authenticate_service();
select tests.set('r1', public.record_push_results(
  array[tests.get('s_ok')::uuid, tests.get('s_ok')::uuid, tests.get('s_prec1')::uuid, tests.get('s_prec2')::uuid, null, gen_random_uuid()],
  array[tests.get('s_fail')::uuid, tests.get('s_fail')::uuid, tests.get('s_fail4')::uuid, tests.get('s_prec1')::uuid,
        tests.get('s_prec2')::uuid, null, gen_random_uuid()],
  array[tests.get('s_gone')::uuid, tests.get('s_prec1')::uuid, null, gen_random_uuid()])::text);
select tests.clear_auth();
select is(tests.get('r1')::jsonb, '{"ok": 1, "failed": 3, "purged": 1, "gone": 2}'::jsonb,
          'B contagens devolvidas: ok 1, failed 3 (repetido conta 1 vez), purged 1 (4→5), gone 2; nulos e inexistentes ignorados');
select is(tests.push_state(tests.get('s_ok')::uuid),    '0:true',  'B p_ok zera failure_count e grava last_success_at');
select is(tests.push_state(tests.get('s_fail')::uuid),  '1:false', 'B p_failed +1 uma vez por id (mesmo repetido)');
select is(tests.push_state(tests.get('s_fail4')::uuid), 'gone',    'B p_failed 4 → 5 apaga (purged)');
select is(tests.push_state(tests.get('s_gone')::uuid),  'gone',    'B p_gone apaga');
select is(tests.push_state(tests.get('s_prec1')::uuid), 'gone',    'B precedência: gone > failed > ok');
select is(tests.push_state(tests.get('s_prec2')::uuid), '2:false', 'B precedência: failed > ok (sem last_success_at, sem zerar)');
select is(tests.push_state(tests.get('s_keep')::uuid),  '2:false', 'B inscrição fora das listas não muda');

select tests.authenticate_service();
select is(public.record_push_results(null, null, null), '{"ok": 0, "failed": 0, "purged": 0, "gone": 0}'::jsonb, 'B null em todas as listas = vazio');
select is(public.record_push_results(), '{"ok": 0, "failed": 0, "purged": 0, "gone": 0}'::jsonb, 'B sem argumentos (defaults) = vazio');
select is(public.record_push_results(p_gone => array[null::uuid]), '{"ok": 0, "failed": 0, "purged": 0, "gone": 0}'::jsonb,
          'B chamada nomeada (PostgREST) com elemento nulo');
select lives_ok($$select public.record_push_results((select array_agg(gen_random_uuid()) from generate_series(1, 10000)))$$,
                'B 10.000 elementos aceitos');
select throws_ok($$select public.record_push_results((select array_agg(gen_random_uuid()) from generate_series(1, 10001)))$$,
                 'P0001', 'INVALID_ARGUMENT', 'B > 10.000 elementos → INVALID_ARGUMENT');
select throws_ok($$select public.record_push_results((select array_agg(gen_random_uuid()) from generate_series(1, 5000)),
                                                     (select array_agg(gen_random_uuid()) from generate_series(1, 4000)),
                                                     (select array_agg(gen_random_uuid()) from generate_series(1, 1001)))$$,
                 'P0001', 'INVALID_ARGUMENT', 'B > 10.000 somando as 3 listas → INVALID_ARGUMENT');
select throws_ok($$select id from public.push_subscriptions limit 1$$, '42501', null, 'B service_role sem SELECT direto em push_subscriptions');
select throws_ok($$update public.push_subscriptions set failure_count = 0$$, '42501', null, 'B service_role sem UPDATE direto em push_subscriptions');
select throws_ok($$delete from public.push_subscriptions$$, '42501', null, 'B service_role sem DELETE direto em push_subscriptions');
select tests.clear_auth();
select is(tests.push_state(tests.get('s_keep')::uuid), '2:false', 'B recusas e chamadas vazias sem efeito');
select tests.authenticate_as('P');
select throws_ok($$select public.record_push_results(array[gen_random_uuid()])$$, '42501', null, 'B authenticated → 42501');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select public.record_push_results(array[gen_random_uuid()])$$, '42501', null, 'B anon → 42501');
select tests.clear_auth();
select is_empty($$select 1 from pg_proc p where p.oid = 'public.record_push_results(uuid[],uuid[],uuid[])'::regprocedure
                   and (not p.prosecdef or not p.proconfig @> array['search_path=""'])$$, 'B record_push_results SECURITY DEFINER com search_path vazio');

-- ================================================================ C) p_reason na auditoria das RPCs admin
select tests.set('audit_c0', tests.audit_mine90()::text);
-- aluno: FORBIDDEN mesmo com motivo inválido (assert_admin vem antes do motivo)
select tests.authenticate_as('A');
select throws_ok(format($$select public.admin_set_role(%L, 'admin', repeat('x', 600))$$, tests.uid('B')), 'P0001', 'FORBIDDEN', 'C aluno admin_set_role(…, p_reason) → FORBIDDEN');
select throws_ok(format($$select public.admin_move_users(array[%L]::uuid[], null, 'x')$$, tests.uid('B')), 'P0001', 'FORBIDDEN', 'C aluno admin_move_users(…, p_reason) → FORBIDDEN');
select throws_ok(format($$select public.admin_regenerate_invite_code(%L, 'x')$$, tests.class_id('Turma X90')), 'P0001', 'FORBIDDEN', 'C aluno admin_regenerate_invite_code(…, p_reason) → FORBIDDEN');
select throws_ok(format($$select public.admin_set_published('word', %L, false, 'x')$$, tests.word('tw02')), 'P0001', 'FORBIDDEN', 'C aluno admin_set_published(…, p_reason) → FORBIDDEN');
select throws_ok(format($$select public.admin_delete_user(%L, 'x')$$, tests.uid('B')), 'P0001', 'FORBIDDEN', 'C aluno admin_delete_user(…, p_reason) → FORBIDDEN');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 1400}', 'x')$$, 'P0001', 'FORBIDDEN', 'C aluno admin_update_settings(…, p_reason) → FORBIDDEN');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok(format($$select public.admin_set_role(%L, 'admin', 'x')$$, tests.uid('B')), '42501', null, 'C anon admin_set_role(…, p_reason) → 42501');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 1400}', 'x')$$, '42501', null, 'C anon admin_update_settings(…, p_reason) → 42501');
select tests.clear_auth();
select is(tests.audit_mine90()::text, tests.get('audit_c0'), 'C recusas (aluno/anon) não auditam');

select tests.authenticate_as('ADM');
-- admin_set_role
select lives_ok(format($$select public.admin_set_role(%L, 'admin', E'  promovido​  ')$$, tests.uid('C')), 'C admin_set_role com motivo (limpo: trim, zero-width)');
select lives_ok(format($$select public.admin_set_role(%L, 'student')$$, tests.uid('C')), 'C admin_set_role chamada antiga (2 argumentos)');
select lives_ok(format($$select public.admin_set_role(p_user_id => %L, p_role => 'admin', p_reason => '   ')$$, tests.uid('C')),
                'C admin_set_role nomeada (PostgREST) com motivo só de espaços = sem motivo');
select is(tests.audit_details('user.set_role', tests.uid('C')::text),
          array['{"from": "student", "to": "admin", "reason": "promovido"}'::jsonb,
                '{"from": "admin", "to": "student"}'::jsonb,
                '{"from": "student", "to": "admin"}'::jsonb],
          'C user.set_role: details.reason só com motivo (sem "reason": null)');
select throws_ok(format($$select public.admin_set_role(%L, 'student', repeat('m', 501))$$, tests.uid('C')), 'P0001', 'INVALID_ARGUMENT',
                 'C admin_set_role motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_value(format('select role::text from public.profiles where id = %L', tests.uid('C'))), 'admin', 'C motivo > 500: sem efeito');
select is(cardinality(tests.audit_details('user.set_role', tests.uid('C')::text)), 3, 'C motivo > 500: sem auditoria');
select lives_ok(format($$select public.admin_set_role(%L, 'student', repeat('m', 500))$$, tests.uid('C')), 'C motivo com exatamente 500 caracteres aceito');
select is(char_length((tests.audit_details('user.set_role', tests.uid('C')::text))[4] ->> 'reason'), 500, 'C motivo de 500 gravado inteiro');

-- admin_move_users
select is(public.admin_move_users(array[tests.uid('B'), tests.uid('A')], tests.class_id('Turma Y90'), 'reorganização'), 2, 'C admin_move_users com motivo');
select is(tests.audit_details('user.move_class', tests.uid('B')::text),
          array[jsonb_build_object('from', null, 'to', tests.class_id('Turma Y90'), 'reason', 'reorganização')],
          'C user.move_class: "from": null preservado + reason');
select is(tests.audit_details('user.move_class', tests.uid('A')::text),
          array[jsonb_build_object('from', tests.class_id('Turma X90'), 'to', tests.class_id('Turma Y90'), 'reason', 'reorganização')],
          'C user.move_class: reason em cada linha');
select is(public.admin_move_users(array[tests.uid('B')], null), 1, 'C admin_move_users chamada antiga (2 argumentos)');
select is((tests.audit_details('user.move_class', tests.uid('B')::text))[2], jsonb_build_object('from', tests.class_id('Turma Y90'), 'to', null),
          'C user.move_class sem motivo: sem a chave reason ("to": null preservado)');
select throws_ok(format($$select public.admin_move_users(array[%L]::uuid[], %L, repeat('m', 501))$$, tests.uid('B'), tests.class_id('Turma X90')),
                 'P0001', 'INVALID_ARGUMENT', 'C admin_move_users motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_count(format('select count(*) from public.class_members where user_id = %L', tests.uid('B'))), 0::bigint, 'C motivo > 500: B continua sem turma');
select is(cardinality(tests.audit_details('user.move_class', tests.uid('B')::text)), 2, 'C motivo > 500: sem auditoria');

-- admin_regenerate_invite_code
select isnt(public.admin_regenerate_invite_code(tests.class_id('Turma X90'), 'código vazou'), 'XRAY-9B9', 'C admin_regenerate_invite_code com motivo');
select ok(public.admin_regenerate_invite_code(tests.class_id('Turma X90')) is not null, 'C admin_regenerate_invite_code chamada antiga (1 argumento)');
select is(tests.audit_details('class.regenerate_code', tests.class_id('Turma X90')::text),
          array['{"reason": "código vazou"}'::jsonb, '{}'::jsonb], 'C class.regenerate_code: {"reason"} com motivo, {} sem (nunca o código)');
select tests.set('code_before', tests.sys_value(format('select invite_code from public.classes where id = %L', tests.class_id('Turma X90'))));
select throws_ok(format($$select public.admin_regenerate_invite_code(%L, repeat('m', 501))$$, tests.class_id('Turma X90')), 'P0001', 'INVALID_ARGUMENT',
                 'C admin_regenerate_invite_code motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_value(format('select invite_code from public.classes where id = %L', tests.class_id('Turma X90'))), tests.get('code_before'),
          'C motivo > 500: código inalterado');
select is(cardinality(tests.audit_details('class.regenerate_code', tests.class_id('Turma X90')::text)), 2, 'C motivo > 500: sem auditoria');

-- admin_set_published (auditado pelo trigger content_audit)
select lives_ok(format($$select public.admin_set_published('word', %L, false, 'tradução errada')$$, tests.word('tw02')), 'C admin_set_published com motivo');
select is(current_setting('bitenglish.audit_reason', true), '', 'C GUC do motivo volta a vazio logo depois do UPDATE');
select lives_ok(format($$update public.words set pt = 'palavra 3b' where id = %L$$, tests.word('tw03')), 'C outra escrita de conteúdo na mesma transação (Data API)');
select lives_ok(format($$select public.admin_set_published('word', %L, false)$$, tests.word('tw04')), 'C admin_set_published chamada antiga (3 argumentos)');
select results_eq(format($$select (d ->> 'reason'), (d -> 'changes' -> 'published')::text from unnest(tests.audit_details('words.update', %L)) d$$, tests.word('tw02')),
                  $$values ('tradução errada'::text, '[true, false]'::text)$$, 'C words.update de admin_set_published: changes + reason');
select is(tests.audit_details('words.update', tests.word('tw03')::text),
          array[jsonb_build_object('changes', jsonb_build_object('pt', jsonb_build_array('palavra3', 'palavra 3b')))],
          'C o motivo não vaza para a escrita de conteúdo seguinte na mesma transação');
select ok(not ((tests.audit_details('words.update', tests.word('tw04')::text))[1] ? 'reason'), 'C admin_set_published sem motivo: sem a chave reason');
select throws_ok(format($$select public.admin_set_published('word', %L, false, repeat('m', 501))$$, tests.word('tw05')), 'P0001', 'INVALID_ARGUMENT',
                 'C admin_set_published motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_value(format('select published::text from public.words where id = %L', tests.word('tw05'))), 'true', 'C motivo > 500: palavra continua publicada');
select is(cardinality(tests.audit_details('words.update', tests.word('tw05')::text)), 0, 'C motivo > 500: sem auditoria');
select throws_ok(format($$select public.admin_set_published('sentence', %L, true, 'x')$$, gen_random_uuid()), 'P0001', 'NOT_FOUND', 'C admin_set_published inexistente → NOT_FOUND');
select is(current_setting('bitenglish.audit_reason', true), '', 'C GUC vazio também depois de NOT_FOUND');

-- admin_update_settings
select lives_ok($$select public.admin_update_settings('{"xp_daily_cap": 1400}', 'ajuste da temporada')$$, 'C admin_update_settings com motivo');
select lives_ok($$select public.admin_update_settings('{"xp_daily_cap": 1300}')$$, 'C admin_update_settings chamada antiga (1 argumento)');
select results_eq($$select d ->> 'reason', d -> 'changes' -> 'xp_daily_cap' -> 1 from unnest(tests.audit_details('settings.update', '1')) with ordinality u(d, o) order by o$$,
                  $$values ('ajuste da temporada'::text, '1400'::jsonb), (null, '1300'::jsonb)$$,
                  'C settings.update: reason junto de changes; sem motivo, sem a chave');
select ok(not ((tests.audit_details('settings.update', '1'))[2] ? 'reason'), 'C settings.update sem motivo: sem a chave reason');
select throws_ok($$select public.admin_update_settings('{"xp_daily_cap": 1200}', repeat('m', 501))$$, 'P0001', 'INVALID_ARGUMENT',
                 'C admin_update_settings motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_value('select xp_daily_cap::text from public.settings where id = 1'), '1300', 'C motivo > 500: settings inalterado');
select is(cardinality(tests.audit_details('settings.update', '1')), 2, 'C motivo > 500: sem auditoria');

-- admin_delete_user (delete_user_cascade com p_details)
select throws_ok(format($$select public.admin_delete_user(%L, repeat('m', 501))$$, tests.uid('D')), 'P0001', 'INVALID_ARGUMENT',
                 'C admin_delete_user motivo > 500 → INVALID_ARGUMENT');
select is(tests.sys_count(format('select count(*) from auth.users where id = %L', tests.uid('D'))), 1::bigint, 'C motivo > 500: conta não excluída');
select is(cardinality(tests.audit_details('user.delete', tests.uid('D')::text)), 0, 'C motivo > 500: sem auditoria');
select lives_ok(format($$select public.admin_delete_user(%L, 'pedido do titular')$$, tests.uid('D')), 'C admin_delete_user com motivo');
select lives_ok(format($$select public.admin_delete_user(%L)$$, tests.uid('E')), 'C admin_delete_user chamada antiga (1 argumento)');
select is(tests.audit_details('user.delete', tests.uid('D')::text), array['{"reason": "pedido do titular"}'::jsonb], 'C user.delete: {"reason"}');
select is(tests.audit_details('user.delete', tests.uid('E')::text), array['{}'::jsonb], 'C user.delete sem motivo: {}');
select tests.clear_auth();
select is(tests.sys_count(format('select count(*) from private.deleted_accounts where user_id in (%L, %L)', tests.uid('D'), tests.uid('E'))), 2::bigint,
          'C admin_delete_user continua gravando o tombstone');
-- delete_my_account continua chamando delete_user_cascade com 2 argumentos
select tests.authenticate_as('W', tests.amr_password(60));
select lives_ok($$select public.delete_my_account()$$, 'C delete_my_account (delete_user_cascade com 2 argumentos) continua funcionando');
select tests.clear_auth();
select is(tests.sys_value(format($$select details::text from public.audit_log where action = 'account_deleted' and target_id = %L$$, tests.uid('W'))), '{}',
          'C account_deleted: details {}');
select function_privs_are('public', 'normalize_audit_reason', array['text'], 'authenticated', array[]::text[], 'C normalize_audit_reason interna (authenticated)');
select function_privs_are('public', 'normalize_audit_reason', array['text'], 'service_role', array[]::text[], 'C normalize_audit_reason interna (service_role)');
select function_privs_are('public', 'delete_user_cascade', array['uuid','text','jsonb'], 'authenticated', array[]::text[], 'C delete_user_cascade interna');
select is_empty($$select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'delete_user_cascade' and pronargs = 2$$,
                'C delete_user_cascade(uuid, text) removida (sem sobrecarga)');
select is((select count(*) from pg_proc where pronamespace = 'public'::regnamespace
            and proname in ('admin_move_users','admin_set_role','admin_regenerate_invite_code','admin_set_published','admin_delete_user','admin_update_settings')), 6::bigint,
          'C uma versão de cada RPC admin (sem sobrecarga → sem PGRST203)');
select is_empty($$select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and p.proname in ('admin_move_users','admin_set_role','admin_regenerate_invite_code','admin_set_published','admin_delete_user','admin_update_settings')
                   and (p.proargnames[p.pronargs] <> 'p_reason' or p.pronargdefaults < 1)$$,
                'C p_reason é o último parâmetro, com default');

-- ================================================================ D) chat_reads, mark_room_read, get_my_chat_rooms
select table_privs_are('public', 'chat_reads', 'anon', array[]::text[], 'D chat_reads sem privilégio para anon');
select table_privs_are('public', 'chat_reads', 'authenticated', array[]::text[], 'D chat_reads sem privilégio para authenticated');
select table_privs_are('public', 'chat_reads', 'service_role', array[]::text[], 'D chat_reads sem privilégio para service_role');
select ok((select relrowsecurity from pg_class where oid = 'public.chat_reads'::regclass), 'D chat_reads com RLS ligada');
select is_empty($$select polname from pg_policy where polrelid = 'public.chat_reads'::regclass$$, 'D chat_reads sem policies');
select col_is_pk('public', 'chat_reads', array['user_id', 'room_id'], 'D chat_reads PK (user_id, room_id)');
select has_index('public', 'chat_reads', 'chat_reads_room_id_idx', array['room_id'], 'D índice chat_reads_room_id_idx (FK cascade)');
select is((select confdeltype::text from pg_constraint where conrelid = 'public.chat_reads'::regclass and confrelid = 'public.chat_rooms'::regclass), 'c', 'D FK room_id on delete cascade');
select is((select confdeltype::text from pg_constraint where conrelid = 'public.chat_reads'::regclass and confrelid = 'public.profiles'::regclass), 'c', 'D FK user_id on delete cascade');
select tests.authenticate_as('R1');
select throws_ok($$select * from public.chat_reads$$, '42501', null, 'D aluno não lê chat_reads direto');
select throws_ok(format($$insert into public.chat_reads (user_id, room_id) values (%L, %L)$$, tests.uid('R1'), tests.general_room()), '42501', null,
                 'D aluno não escreve chat_reads direto');
select tests.clear_auth();

-- cenário
select tests.dm_room('R1', 'R3');
select tests.set('dm13', tests.dm_room('R1', 'R3')::text);
select tests.set('dm23', tests.dm_room('R2', 'R3')::text);
select tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L)', tests.uid('R1'), tests.uid('RB')));
-- marcos padrão deslocados para o passado (turma e DM) ou para o futuro (geral, onde o E2E pode gravar em paralelo)
select tests.sys_exec(format($$update public.class_members set joined_at = now() - interval '1 hour' where user_id in (%L, %L)$$, tests.uid('R1'), tests.uid('K1')));
select tests.sys_exec(format($$update public.chat_members set joined_at = now() - interval '1 hour' where user_id = %L and room_id = %L$$, tests.uid('R1'), tests.get('dm13')));
select tests.sys_exec(format($$update public.profiles set created_at = now() + interval '10 days' where id = %L$$, tests.uid('R1')));
-- geral
select tests.put_message(tests.general_room(), 'R2', 'geral antes do cadastro', now() + interval '10 days' - interval '1 second');
select tests.put_messages(tests.general_room(), 'R2', 2, now() + interval '10 days' + interval '1 second');
select tests.put_message(tests.general_room(), null, 'autor removido', now() + interval '10 days' + interval '3 seconds');
select tests.set('g_own', tests.put_message(tests.general_room(), 'R1', 'minha', now() + interval '10 days' + interval '4 seconds')::text);
select tests.put_message(tests.general_room(), 'RB', 'do bloqueado', now() + interval '10 days' + interval '5 seconds');
-- turma
select tests.put_message(tests.class_room('Turma R90'), 'R2', 'antes de entrar', now() - interval '2 hours');
select tests.put_message(tests.class_room('Turma R90'), 'R2', 'turma 1', now() - interval '50 minutes');
select tests.put_message(tests.class_room('Turma R90'), 'R2', 'turma 2', now() - interval '40 minutes');
select tests.put_message(tests.class_room('Turma R90'), 'R1', 'turma minha', now() - interval '30 minutes');
select tests.set('m_del', tests.put_message(tests.class_room('Turma R90'), 'R2', 'turma apagada', now() - interval '20 minutes')::text);
select tests.sys_exec(format($$update public.messages set body = '', deleted_at = now(), deleted_by = %L where id = %L$$, tests.uid('ADM'), tests.get('m_del')));
-- DM
select tests.put_message(tests.get('dm13')::uuid, 'R3', 'dm antes', now() - interval '2 hours');
select tests.put_message(tests.get('dm13')::uuid, 'R3', 'dm 1', now() - interval '30 minutes');
select tests.put_message(tests.get('dm13')::uuid, null, 'dm de autor removido', now() - interval '25 minutes');
-- teto
select tests.put_messages(tests.class_room('Turma K90'), 'K2', 150, now() - interval '50 minutes');

select tests.authenticate_as('R1');
select results_eq($$select kind::text, title, class_id, other_user_id from public.get_my_chat_rooms() where kind <> 'direct'$$,
                  format($$values ('general'::text, 'Geral'::text, null::uuid, null::uuid), ('class', 'Turma R90', %L::uuid, null)$$, tests.class_id('Turma R90')),
                  'D get_my_chat_rooms: geral e turma com as colunas atuais');
select results_eq($$select title, other_user_id, other_display_name from public.get_my_chat_rooms() where kind = 'direct'$$,
                  format($$values ('Teste R3'::text, %L::uuid, 'Teste R3'::text)$$, tests.uid('R3')), 'D get_my_chat_rooms: DM com o outro participante');
select results_eq($$select kind::text from public.get_my_chat_rooms()$$, $$values ('general'::text), ('class'), ('direct')$$,
                  'D ordem: geral, turma, DM');
-- geral (marco = profiles.created_at)
select results_eq(format($$select last_message_at = now() + interval '10 days 4 seconds', last_message_preview, last_message_sender_id, unread_count from tests.room_row(%L)$$, tests.general_room()),
                  format($$values (true, 'minha'::text, %L::uuid, 3)$$, tests.uid('R1')),
                  'D geral: última visível ignora o bloqueado; não lidas = depois do cadastro, de outros (autor removido conta), sem o bloqueado');
-- turma (marco = class_members.joined_at)
select results_eq(format($$select last_message_at = now() - interval '20 minutes', last_message_preview, last_message_sender_id, unread_count from tests.room_row(%L)$$, tests.class_room('Turma R90')),
                  format($$values (true, null::text, %L::uuid, 2)$$, tests.uid('R2')),
                  'D turma: última apagada → prévia nula; não lidas sem a apagada, sem as próprias, depois da entrada');
-- DM (marco = chat_members.joined_at)
select results_eq(format($$select last_message_preview, last_message_sender_id, unread_count from tests.room_row(%L)$$, tests.get('dm13')),
                  $$values ('dm de autor removido'::text, null::uuid, 2)$$, 'D DM: autor removido (sender nulo) na prévia e nas não lidas');
-- teto 100
select tests.clear_auth();
select tests.authenticate_as('K1');
select is((select unread_count from tests.room_row(tests.class_room('Turma K90'))), 100, 'D unread_count com teto 100 (150 não lidas)');
select tests.clear_auth();
-- quem não bloqueou vê o bloqueado como última
select tests.authenticate_as('R2');
select is((select last_message_sender_id from tests.room_row(tests.general_room())), tests.uid('RB'), 'D bloqueio é do chamador: quem não bloqueou vê a mensagem');
select tests.clear_auth();

-- mark_room_read
select tests.authenticate_as('R1');
select is(public.mark_room_read(tests.class_room('Turma R90')), now(), 'D mark_room_read devolve o marco gravado (now)');
select is((select unread_count from tests.room_row(tests.class_room('Turma R90'))), 0, 'D depois de marcar: 0 não lidas');
select tests.clear_auth();
select tests.put_message(tests.class_room('Turma R90'), 'R2', repeat('y', 200), now() + interval '1 minute');
select tests.authenticate_as('R1');
select results_eq(format($$select char_length(last_message_preview), unread_count from tests.room_row(%L)$$, tests.class_room('Turma R90')),
                  $$values (120, 1)$$, 'D mensagem nova depois do marco: 1 não lida; prévia = left(body, 120)');
select is(public.mark_room_read(tests.get('dm13')::uuid), now(), 'D mark_room_read na própria DM');
select is(public.mark_room_read(tests.general_room()), now(), 'D mark_room_read na geral');
select tests.clear_auth();
select tests.sys_exec(format($$update public.chat_reads set last_read_at = now() + interval '1 day' where user_id = %L and room_id = %L$$, tests.uid('R1'), tests.class_room('Turma R90')));
select tests.authenticate_as('R1');
select is(public.mark_room_read(tests.class_room('Turma R90')), now() + interval '1 day', 'D mark_room_read monotônico (greatest)');
select is(tests.sys_count(format('select count(*) from public.chat_reads where user_id = %L', tests.uid('R1'))), 3::bigint, 'D uma linha por sala marcada (upsert)');
select throws_ok(format('select public.mark_room_read(%L)', tests.class_room('Turma K90')), 'P0001', 'CHAT_ROOM_FORBIDDEN', 'D turma alheia → CHAT_ROOM_FORBIDDEN');
select throws_ok(format('select public.mark_room_read(%L)', tests.get('dm23')), 'P0001', 'CHAT_ROOM_FORBIDDEN', 'D DM alheia → CHAT_ROOM_FORBIDDEN');
select throws_ok(format('select public.mark_room_read(%L)', gen_random_uuid()), 'P0001', 'CHAT_ROOM_FORBIDDEN', 'D sala inexistente → CHAT_ROOM_FORBIDDEN');
select throws_ok($$select public.mark_room_read(null)$$, 'P0001', 'INVALID_ARGUMENT', 'D sala nula → INVALID_ARGUMENT');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select throws_ok(format('select public.mark_room_read(%L)', tests.get('dm23')), 'P0001', 'CHAT_ROOM_FORBIDDEN', 'D admin também não marca DM alheia');
select tests.clear_auth();
select tests.suspend('SUS');
select tests.authenticate_as('SUS');
select is(public.mark_room_read(tests.general_room()), now(), 'D suspenso pode marcar leitura');
select tests.clear_auth();
select tests.ban('BAN');
select tests.authenticate_as('BAN');
select throws_ok(format('select public.mark_room_read(%L)', tests.general_room()), 'P0001', 'ACCOUNT_BANNED', 'D banido → ACCOUNT_BANNED (mark_room_read)');
select throws_ok($$select * from public.get_my_chat_rooms()$$, 'P0001', 'ACCOUNT_BANNED', 'D banido → ACCOUNT_BANNED (get_my_chat_rooms)');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok(format('select public.mark_room_read(%L)', tests.general_room()), '42501', null, 'D anon → 42501 (mark_room_read)');
select throws_ok($$select * from public.get_my_chat_rooms()$$, '42501', null, 'D anon → 42501 (get_my_chat_rooms)');
select tests.clear_auth();
select tests.sys_exec(format('delete from public.chat_rooms where id = %L', tests.get('dm13')));
select is(tests.sys_count(format('select count(*) from public.chat_reads where room_id = %L', tests.get('dm13'))), 0::bigint, 'D DM apagada → chat_reads em cascata');

-- ================================================================ E) messages.client_id (reenvio idempotente)
select set_eq($$select a.attname::text from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attnum > 0 and not a.attisdropped
                 and has_column_privilege('authenticated', 'public.messages', a.attname, 'INSERT')$$,
              array['room_id','body','client_id'], 'E INSERT em messages só em room_id, body, client_id');
select ok(not has_any_column_privilege('authenticated', 'public.messages', 'UPDATE'), 'E nenhum UPDATE em messages para authenticated');
select col_type_is('public', 'messages', 'client_id', 'uuid', 'E messages.client_id uuid');
select col_is_unique('public', 'messages', array['sender_id', 'client_id'], 'E UNIQUE (sender_id, client_id)');
select tests.set('cid1', gen_random_uuid()::text);
select tests.set('cid2', gen_random_uuid()::text);
select tests.set('cid3', gen_random_uuid()::text);
select tests.set('roomE', tests.class_room('Turma E90')::text);
select tests.authenticate_as('E1');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'olá turma', %L) returning id$$, tests.get('roomE'), tests.get('cid1'))), 1,
          'E 1º envio com client_id grava 1 linha');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'olá turma', %L) returning id$$, tests.get('roomE'), tests.get('cid1'))), 0,
          'E reenvio com o mesmo client_id: sem erro e 0 linhas (no-op; RETURNING vazio → data null no maybeSingle)');
select is((select count(*) from public.messages where sender_id = auth.uid() and client_id = tests.get('cid1')::uuid), 1::bigint,
          'E contrato: buscar a mensagem já gravada por client_id (sender_id = eu)');
select tests.clear_auth();
select tests.authenticate_as('E2');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'mesmo id, outra pessoa', %L)$$, tests.get('roomE'), tests.get('cid1'))), 1,
          'E o mesmo client_id de outro remetente não colide');
select tests.clear_auth();
select is(tests.sys_count(format('select messages_sent from public.user_stats where user_id = %L', tests.uid('E1'))), 1::bigint, 'E reenvio no-op não conta em messages_sent');
-- suspenso: reenvio continua no-op; mensagem nova → CHAT_SUSPENDED
select tests.suspend('E1');
select tests.authenticate_as('E1');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'olá turma', %L)$$, tests.get('roomE'), tests.get('cid1'))), 0,
          'E reenvio depois de suspenso: no-op (sem CHAT_SUSPENDED)');
select throws_ok(format($$insert into public.messages (room_id, body, client_id) values (%L, 'nova', %L)$$, tests.get('roomE'), gen_random_uuid()), 'P0001', 'CHAT_SUSPENDED',
                 'E mensagem nova do suspenso → CHAT_SUSPENDED');
select tests.clear_auth();
-- limite por minuto: reenvio continua no-op
select tests.authenticate_as('E2');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'primeira', %L)$$, tests.get('roomE'), tests.get('cid2'))), 1, 'E E2 envia com client_id');
select tests.clear_auth();
select tests.put_messages(tests.get('roomE')::uuid, 'E2', tests.sys_value('select chat_max_per_minute from public.settings where id = 1')::integer, now());
select tests.authenticate_as('E2');
select throws_ok(format($$insert into public.messages (room_id, body, client_id) values (%L, 'nova', %L)$$, tests.get('roomE'), gen_random_uuid()), 'P0001', 'CHAT_RATE_MINUTE',
                 'E no limite por minuto: mensagem nova → CHAT_RATE_MINUTE');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'primeira', %L)$$, tests.get('roomE'), tests.get('cid2'))), 0,
          'E reenvio no limite por minuto: no-op (não conta no limite)');
select tests.clear_auth();
-- banido: ACCOUNT_BANNED vem antes do no-op
select tests.authenticate_as('E3');
select is(tests.rowcount(format($$insert into public.messages (room_id, body, client_id) values (%L, 'oi', %L)$$, tests.get('roomE'), tests.get('cid3'))), 1, 'E E3 envia com client_id');
select tests.clear_auth();
select tests.ban('E3');
select tests.authenticate_as('E3');
select throws_ok(format($$insert into public.messages (room_id, body, client_id) values (%L, 'oi', %L)$$, tests.get('roomE'), tests.get('cid3')), 'P0001', 'ACCOUNT_BANNED',
                 'E banido: ACCOUNT_BANNED antes do no-op de reenvio');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok(format($$insert into public.messages (room_id, body, client_id) values (%L, 'oi', %L)$$, tests.get('roomE'), gen_random_uuid()), '42501', null, 'E anon → 42501');
select tests.clear_auth();
-- corrida de 2 reenvios simultâneos: quem passa do EXISTS cai na UNIQUE
select throws_ok(format($$select tests.raw_message(%L, %L, 'corrida', %L)$$,
                        tests.get('roomE'), tests.uid('E2'), tests.get('cid2')), '23505', null,
                 'E duplicata que escapa do trigger (corrida) → 23505 messages_sender_client_id_key');
select ok((select p.prosrc ~ 'assert_active_user\(\);\s+--[^\n]*\n[^\n]*\n\s+if new\.client_id is not null' from pg_proc p where p.oid = 'public.messages_before_insert()'::regprocedure),
          'E ordem do trigger: no-op de reenvio logo depois de assert_active_user()');

-- ================================================================ F) search_public_profiles
select tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L), (%L, %L)',
                             tests.uid('F0'), tests.uid('F4'), tests.uid('F5'), tests.uid('F0')));
select tests.ban('F3');
select tests.authenticate_as('F0');
select results_eq($$select id from public.search_public_profiles('QZVÉA')$$,
                  format($$values (%L::uuid), (%L::uuid), (%L::uuid)$$, tests.uid('F1'), tests.uid('F2'), tests.uid('F6')),
                  'F sem acento/caixa; começa com o termo primeiro, depois nome; sem o chamador, banido e bloqueios nos 2 sentidos');
select results_eq($$select display_name, avatar_key from public.search_public_profiles('qzvea', 1)$$, $$values ('Qzvea Um'::text, 'avatar-01'::text)$$,
                  'F p_limit 1 e só dados públicos (nome, avatar)');
select is(pg_get_function_result('public.search_public_profiles(text,integer)'::regprocedure), 'TABLE(id uuid, display_name text, avatar_key text)',
          'F retorno só com id, display_name, avatar_key');
select results_eq($$select id from public.search_public_profiles(E'  qzvea \t  um ')$$, format($$values (%L::uuid)$$, tests.uid('F1')), 'F espaços colapsados');
select results_eq($$select id from public.search_public_profiles('qzvea_')$$, format($$values (%L::uuid)$$, tests.uid('F6')), 'F "_" escapado (não é curinga)');
select is_empty($$select id from public.search_public_profiles('%%')$$, 'F "%" escapado (não é curinga)');
select is_empty($$select id from public.search_public_profiles('Qzvea Zero')$$, 'F nunca devolve o próprio chamador');
select throws_ok($$select * from public.search_public_profiles('q')$$, 'P0001', 'INVALID_ARGUMENT', 'F 1 caractere → INVALID_ARGUMENT');
select throws_ok($$select * from public.search_public_profiles('  q  ')$$, 'P0001', 'INVALID_ARGUMENT', 'F 1 caractere depois da limpeza → INVALID_ARGUMENT');
select throws_ok($$select * from public.search_public_profiles(repeat('a', 41))$$, 'P0001', 'INVALID_ARGUMENT', 'F 41 caracteres → INVALID_ARGUMENT');
select lives_ok($$select * from public.search_public_profiles(repeat('a', 40))$$, 'F 40 caracteres aceitos');
select throws_ok($$select * from public.search_public_profiles(null)$$, 'P0001', 'INVALID_ARGUMENT', 'F termo nulo → INVALID_ARGUMENT');
select throws_ok($$select * from public.search_public_profiles('qzvea', 0)$$, 'P0001', 'INVALID_ARGUMENT', 'F p_limit 0 → INVALID_ARGUMENT');
select throws_ok($$select * from public.search_public_profiles('qzvea', 51)$$, 'P0001', 'INVALID_ARGUMENT', 'F p_limit 51 → INVALID_ARGUMENT');
select throws_ok($$select * from public.search_public_profiles('qzvea', null)$$, 'P0001', 'INVALID_ARGUMENT', 'F p_limit nulo → INVALID_ARGUMENT');
select tests.clear_auth();
select tests.authenticate_as('F4');
select is_empty($$select id from public.search_public_profiles('qzvea zero')$$, 'F o bloqueado também não acha quem o bloqueou');
select tests.clear_auth();
select tests.authenticate_as('F3');
select throws_ok($$select * from public.search_public_profiles('qzvea')$$, 'P0001', 'ACCOUNT_BANNED', 'F banido → ACCOUNT_BANNED');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select * from public.search_public_profiles('qzvea')$$, '42501', null, 'F anon → 42501');
select tests.clear_auth();

-- ================================================================ G) get_public_profile
select tests.sys_exec(format('update public.user_stats set xp_total = 350 where user_id = %L', tests.uid('G1')));
select tests.sys_exec(format($$insert into public.user_achievements (user_id, achievement_code) values (%L, 'fast-talker'), (%L, 'first-lesson'), (%L, 'perfect-round')$$,
                             tests.uid('G1'), tests.uid('G1'), tests.uid('G1')));
select tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L)', tests.uid('G2'), tests.uid('G0')));
select tests.ban('GB');
select is(pg_get_function_result('public.get_public_profile(uuid)'::regprocedure),
          'TABLE(id uuid, display_name text, avatar_key text, level integer, class_id uuid, class_name text, class_emblem_symbol text, class_emblem_color text, achievements text[], blocked_by_me boolean)',
          'G colunas do contrato (sem XP, e-mail, papel, invite_code, datas)');
select tests.authenticate_as('G0');
select results_eq(format('select id, display_name, avatar_key, level, class_id, class_name, class_emblem_symbol, class_emblem_color, achievements, blocked_by_me from public.get_public_profile(%L)', tests.uid('G1')),
                  format($$values (%L::uuid, 'Teste G1'::text, 'avatar-01'::text, 3, %L::uuid, 'Turma G90'::text, 'lightning'::text, 'full'::text,
                                   array['first-lesson','perfect-round','fast-talker']::text[], false)$$, tests.uid('G1'), tests.class_id('Turma G90')),
                  'G nível por level_for_xp(350) = 3, turma com emblema, conquistas na ordem de sort_order, blocked_by_me false');
select results_eq(format('select level, class_id, class_name, achievements from public.get_public_profile(%L)', tests.uid('G2')),
                  $$values (1, null::uuid, null::text, '{}'::text[])$$, 'G sem XP, sem turma e sem conquistas: nível 1, turma nula, {}');
select is((select blocked_by_me from public.get_public_profile(tests.uid('G2'))), false, 'G nunca revela que o perfil bloqueou o chamador');
select tests.clear_auth();
select tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L)', tests.uid('G0'), tests.uid('G1')));
select tests.authenticate_as('G0');
select is((select blocked_by_me from public.get_public_profile(tests.uid('G1'))), true, 'G blocked_by_me = o chamador bloqueou o perfil');
select is_empty(format('select * from public.get_public_profile(%L)', tests.uid('GB')), 'G perfil banido → 0 linhas');
select is_empty(format('select * from public.get_public_profile(%L)', gen_random_uuid()), 'G perfil inexistente → 0 linhas');
select is((select id from public.get_public_profile(tests.uid('G0'))), tests.uid('G0'), 'G o próprio perfil também funciona');
select throws_ok($$select * from public.get_public_profile(null)$$, 'P0001', 'INVALID_ARGUMENT', 'G nulo → INVALID_ARGUMENT');
select tests.clear_auth();
select tests.authenticate_as('GB');
select throws_ok(format('select * from public.get_public_profile(%L)', tests.uid('G1')), 'P0001', 'ACCOUNT_BANNED', 'G banido → ACCOUNT_BANNED');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok(format('select * from public.get_public_profile(%L)', tests.uid('G1')), '42501', null, 'G anon → 42501');
select tests.clear_auth();

-- ================================================================ H) admin_list_users
select tests.sys_exec(format($$update public.profiles set created_at = now() - (interval '1 hour' * array_position(%L::uuid[], id)) where id = any (%L::uuid[])$$,
                             array[tests.uid('H1'), tests.uid('H2'), tests.uid('H3'), tests.uid('H4'), tests.uid('H5')],
                             array[tests.uid('H1'), tests.uid('H2'), tests.uid('H3'), tests.uid('H4'), tests.uid('H5')]));
select tests.sys_exec(format($$update auth.users set last_sign_in_at = case id when %L::uuid then now() - interval '1 hour' else now() - interval '2 hours' end where id in (%L, %L)$$,
                             tests.uid('H5'), tests.uid('H5'), tests.uid('H1')));
select tests.sys_exec(format($$update auth.users set last_sign_in_at = null where id in (%L, %L, %L)$$, tests.uid('H2'), tests.uid('H3'), tests.uid('H4')));
select tests.suspend('H2');
select tests.ban('H3');
select tests.set('audit_h0', tests.audit_mine90()::text);
select tests.authenticate_as('ADM');
select is(pg_get_function_result('public.admin_list_users(text,integer,integer,app_role,text,uuid,boolean,text)'::regprocedure),
          'TABLE(id uuid, email text, display_name text, avatar_key text, role app_role, class_id uuid, class_name text, created_at timestamp with time zone, last_sign_in_at timestamp with time zone, suspended_until timestamp with time zone, banned boolean, xp_total integer, current_streak integer, last_active_date date, total_count bigint)',
          'H as 14 colunas atuais na mesma ordem + total_count bigint');
select results_eq($$select id, total_count from public.admin_list_users('Hqx', 100, 0)$$,
                  format($$values (%L::uuid, 5::bigint), (%L, 5), (%L, 5), (%L, 5), (%L, 5)$$, tests.uid('H1'), tests.uid('H2'), tests.uid('H3'), tests.uid('H4'), tests.uid('H5')),
                  'H ordem padrão created_at desc; total_count antes do limit');
select results_eq($$select id, total_count from public.admin_list_users('Hqx', 2, 2)$$,
                  format($$values (%L::uuid, 5::bigint), (%L, 5)$$, tests.uid('H3'), tests.uid('H4')), 'H limit/offset com total_count = total do filtro');
select results_eq($$select id from public.admin_list_users(p_search => 'Hqx', p_order => 'display_name')$$,
                  format($$values (%L::uuid), (%L), (%L), (%L), (%L)$$, tests.uid('H1'), tests.uid('H2'), tests.uid('H4'), tests.uid('H5'), tests.uid('H3')),
                  'H p_order display_name (lower, id)');
select results_eq($$select id from public.admin_list_users(p_search => 'Hqx', p_order => 'last_sign_in')$$,
                  format($$values (%L::uuid), (%L), (%L), (%L), (%L)$$, tests.uid('H5'), tests.uid('H1'), tests.uid('H2'), tests.uid('H4'), tests.uid('H3')),
                  'H p_order last_sign_in (desc, nulos no fim por nome)');
select results_eq($$select id from public.admin_list_users(p_search => 'Hqx', p_role => 'admin')$$, format($$values (%L::uuid)$$, tests.uid('H4')), 'H p_role admin');
select results_eq($$select id, banned from public.admin_list_users(p_search => 'Hqx', p_status => 'banned')$$, format($$values (%L::uuid, true)$$, tests.uid('H3')), 'H p_status banned');
select results_eq($$select id, suspended_until is not null from public.admin_list_users(p_search => 'Hqx', p_status => 'suspended')$$, format($$values (%L::uuid, true)$$, tests.uid('H2')),
                  'H p_status suspended (não banido e suspensão em vigor)');
select results_eq($$select id from public.admin_list_users(p_search => 'Hqx', p_status => 'active')$$,
                  format($$values (%L::uuid), (%L), (%L)$$, tests.uid('H1'), tests.uid('H4'), tests.uid('H5')), 'H p_status active');
select results_eq(format($$select id, class_name from public.admin_list_users(p_search => 'Hqx', p_class_id => %L)$$, tests.class_id('Turma H90')),
                  format($$values (%L::uuid, 'Turma H90'::text), (%L, 'Turma H90')$$, tests.uid('H1'), tests.uid('H3')), 'H p_class_id');
select results_eq($$select id, total_count from public.admin_list_users(p_search => 'Hqx', p_no_class => true)$$,
                  format($$values (%L::uuid, 3::bigint), (%L, 3), (%L, 3)$$, tests.uid('H2'), tests.uid('H4'), tests.uid('H5')), 'H p_no_class');
select results_eq(format($$select id, total_count from public.admin_list_users(%L)$$, tests.uid('H3')), format($$values (%L::uuid, 1::bigint)$$, tests.uid('H3')),
                  'H busca por UUID completo → id =');
select results_eq(format($$select id from public.admin_list_users(%L)$$, upper(tests.uid('H3')::text)), format($$values (%L::uuid)$$, tests.uid('H3')),
                  'H UUID completo em maiúsculas');
select ok(tests.uid('H2') in (select id from public.admin_list_users(left(tests.uid('H2')::text, 13), 100, 0)), 'H ≥ 8 caracteres de [0-9a-f-] → prefixo do id');
select ok(tests.uid('H2') not in (select id from public.admin_list_users(right(tests.uid('H2')::text, 8), 100, 0)), 'H o trecho de id casa só como prefixo');
select is((select id from public.admin_list_users(tests.email('H5'), 10, 0)), tests.uid('H5'), 'H busca por e-mail continua');
select lives_ok($$select * from public.admin_list_users(null, 10, 0)$$, 'H chamada antiga (3 argumentos posicionais)');
select throws_ok(format($$select * from public.admin_list_users(p_class_id => %L, p_no_class => true)$$, tests.class_id('Turma H90')), 'P0001', 'INVALID_ARGUMENT',
                 'H p_class_id com p_no_class → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(p_status => 'deleted')$$, 'P0001', 'INVALID_ARGUMENT', 'H p_status desconhecido → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(p_order => 'xp')$$, 'P0001', 'INVALID_ARGUMENT', 'H p_order desconhecido → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(p_order => null)$$, 'P0001', 'INVALID_ARGUMENT', 'H p_order nulo → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(null, 101, 0)$$, 'P0001', 'INVALID_ARGUMENT', 'H p_limit 101 → INVALID_ARGUMENT');
select throws_ok($$select * from public.admin_list_users(repeat('a', 101))$$, 'P0001', 'INVALID_ARGUMENT', 'H busca > 100 → INVALID_ARGUMENT');
select tests.clear_auth();
select is(tests.audit_mine90()::text, tests.get('audit_h0'), 'H leitura sem auditoria');
select tests.authenticate_as('A');
select throws_ok($$select * from public.admin_list_users(p_status => 'banned')$$, 'P0001', 'FORBIDDEN', 'H aluno → FORBIDDEN');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select * from public.admin_list_users()$$, '42501', null, 'H anon → 42501');
select tests.clear_auth();

-- ================================================================ convenções das funções novas/alteradas
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and p.proname in ('record_push_results','mark_room_read','get_my_chat_rooms','search_public_profiles','get_public_profile',
                                     'admin_list_users','admin_move_users','admin_set_role','admin_regenerate_invite_code','admin_set_published',
                                     'admin_delete_user','admin_update_settings','delete_user_cascade','content_audit','messages_before_insert')
                   and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'], false))$$,
                'convenção: funções novas/alteradas SECURITY DEFINER com search_path vazio');
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and p.proname in ('record_push_results','normalize_audit_reason','mark_room_read','get_my_chat_rooms','search_public_profiles',
                                     'get_public_profile','admin_list_users','admin_move_users','admin_set_role','admin_regenerate_invite_code',
                                     'admin_set_published','admin_delete_user','admin_update_settings','delete_user_cascade')
                   and obj_description(p.oid, 'pg_proc') is null$$,
                'convenção: comment on function em toda função nova/alterada');
select is_empty($$select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
                   and p.proname in ('record_push_results','normalize_audit_reason','mark_room_read','search_public_profiles','get_public_profile')
                   and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('public', p.oid, 'EXECUTE'))$$,
                'convenção: nada para anon/PUBLIC nas funções novas');

select * from finish();
rollback;
