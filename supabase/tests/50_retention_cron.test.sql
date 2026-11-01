-- 50 · Retenção e serviço: purge_expired_data (service_role), claim_streak_reminder_targets (idempotente),
-- jobs pg_cron (modelo.md §11; SR-DA-44, 49)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.sys_exec('delete from public.push_subscriptions');
  foreach k in array array['P','R1','R2','R3','R4','R5','R6'] loop
    perform tests.create_user(k);
  end loop;
end $$;

-- ================================================================ purge_expired_data: dados sintéticos com backdate (como postgres)
create temp table ids (k text primary key, id text);
with g as (
  insert into public.game_sessions (user_id, mode, game_type, status, started_at, completed_at, reject_reason) values
    (tests.uid('P'), 'free', 'memory', 'completed', now() - interval '91 days', now() - interval '91 days', null),
    (tests.uid('P'), 'free', 'memory', 'completed', now() - interval '89 days', now() - interval '89 days', null),
    (tests.uid('P'), 'free', 'memory', 'started',   now() - interval '25 hours', null, null),
    (tests.uid('P'), 'free', 'memory', 'started',   now() - interval '2 hours',  null, null)
  returning id, started_at)
insert into ids select case when started_at < now() - interval '90 days' then 'gs_91'
                            when started_at < now() - interval '80 days' then 'gs_89'
                            when started_at < now() - interval '1 day' then 'gs_open_25h' else 'gs_open_2h' end, id::text from g;
insert into ids values ('msg_181', tests.put_message(tests.general_room(), 'P', 'antiga 181', now() - interval '181 days')::text),
                       ('msg_179', tests.put_message(tests.general_room(), 'P', 'antiga 179', now() - interval '179 days')::text);
insert into public.moderated_messages (message_id, original_body) values ((select id::uuid from ids where k = 'msg_181'), 'copia');
insert into public.reports (reporter_id, message_id, reason, message_snapshot, status, resolved_at) values
  (tests.uid('R1'), (select id::uuid from ids where k = 'msg_181'), 'spam', 'antiga 181', 'open', null);
with c as (
  insert into public.class_join_attempts (user_id, attempted_at) values (tests.uid('P'), now() - interval '8 days'), (tests.uid('P'), now() - interval '6 days')
  returning id, attempted_at)
insert into ids select case when attempted_at < now() - interval '7 days' then 'cja_8' else 'cja_6' end, id::text from c;
with r as (
  insert into public.reports (reporter_id, reported_user_id, reason, status, resolved_at, created_at) values
    (tests.uid('P'), tests.uid('R1'), 'spam', 'resolved',  now() - interval '366 days', now() - interval '400 days'),
    (tests.uid('P'), tests.uid('R2'), 'spam', 'dismissed', now() - interval '364 days', now() - interval '400 days'),
    (tests.uid('P'), tests.uid('R3'), 'spam', 'open',      null,                        now() - interval '900 days')
  returning id, status)
insert into ids select 'rep_' || status, id::text from r;
with r as (
  insert into public.content_reports (reporter_id, game_type, reason, status, resolved_at) values
    (tests.uid('P'), 'memory', 'typo', 'resolved', now() - interval '366 days'),
    (tests.uid('P'), 'memory', 'typo', 'resolved', now() - interval '364 days')
  returning id, resolved_at)
insert into ids select case when resolved_at < now() - interval '365 days' then 'crep_366' else 'crep_364' end, id::text from r;
with a as (
  insert into public.audit_log (actor_id, action, target_type, target_id, created_at) values
    (null, 'test.old', 'test', 'a25', now() - interval '25 months'),
    (null, 'test.old', 'test', 'a23', now() - interval '23 months')
  returning id, target_id)
insert into ids select 'audit_' || target_id, id::text from a;
with p as (
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, failure_count) values
    (tests.uid('P'), 'https://fcm.googleapis.com/fcm/send/f5', repeat('A', 87), repeat('b', 22), 5),
    (tests.uid('P'), 'https://fcm.googleapis.com/fcm/send/f4', repeat('A', 87), repeat('b', 22), 4)
  returning id, failure_count)
insert into ids select 'push_' || failure_count, id::text from p;
insert into private.deleted_accounts (user_id, deleted_at) values ('00000000-0000-4000-8000-000000000061', now() - interval '61 days'),
                                                                  ('00000000-0000-4000-8000-000000000059', now() - interval '59 days');
insert into public.streak_reminders (user_id, day) values (tests.uid('P'), public.app_today() - 8), (tests.uid('P'), public.app_today() - 7);
insert into public.ai_usage (user_id, day, count) values (tests.uid('P'), public.app_today() - 31, 3), (tests.uid('P'), public.app_today() - 30, 3);

select tests.authenticate_as('P');
select throws_ok($$select public.purge_expired_data()$$, '42501', null, 'SR-DA-04 authenticated não executa purge_expired_data');
select tests.clear_auth();
select tests.authenticate_service();
select tests.set('purge', public.purge_expired_data()::text);
select tests.clear_auth();

select ok(tests.get('purge')::jsonb ?& array['game_sessions','messages','class_join_attempts','reports','content_reports','audit_log',
                                             'push_subscriptions','deleted_accounts','streak_reminders','ai_usage','stale_sessions_expired'],
          '§11 purge_expired_data devolve as contagens por tabela');
select results_eq($$select k from ids i where exists (select 1 from public.game_sessions g where g.id::text = i.id) and k like 'gs%' order by k$$,
                  $$values ('gs_89'::text), ('gs_open_25h'), ('gs_open_2h')$$, 'SR-DA-49 game_sessions: 91 dias apagada, 89 dias mantida');
select results_eq($$select status::text, reject_reason from public.game_sessions where id = (select id::uuid from ids where k = 'gs_open_25h')$$,
                  $$values ('expired'::text, 'SESSION_EXPIRED'::text)$$, '§11 partida aberta há > 1 dia → expired/SESSION_EXPIRED');
select is((select status::text from public.game_sessions where id = (select id::uuid from ids where k = 'gs_open_2h')), 'started', '§11 partida aberta há 2 h continua aberta');
select results_eq($$select body from public.messages where id in (select id::uuid from ids where k like 'msg%')$$, $$values ('antiga 179'::text)$$,
                  'SR-DA-49 messages: 181 dias apagada, 179 dias mantida');
select is((select count(*) from public.moderated_messages where message_id = (select id::uuid from ids where k = 'msg_181')), 0::bigint,
          '§5.13b moderated_messages sai junto com a mensagem (cascade)');
select results_eq($$select message_id, message_snapshot from public.reports where reporter_id = tests.uid('R1')$$, $$values (null::uuid, 'antiga 181'::text)$$,
                  '§5.16 denúncia mantém o snapshot quando a retenção apaga a mensagem');
select set_eq($$select k from ids i where k like 'cja%' and exists (select 1 from public.class_join_attempts a where a.id::text = i.id)$$, array['cja_6'],
              '§11 class_join_attempts: 7 dias');
select set_eq($$select k from ids i where k like 'rep%' and exists (select 1 from public.reports r where r.id::text = i.id)$$, array['rep_dismissed', 'rep_open'],
              '§11 reports: resolvida há 366 d apagada; descartada há 364 d e aberta antiga mantidas');
select set_eq($$select k from ids i where k like 'crep%' and exists (select 1 from public.content_reports r where r.id::text = i.id)$$, array['crep_364'],
              '§11 content_reports: 365 dias após resolução');
select set_eq($$select k from ids i where k like 'audit%' and exists (select 1 from public.audit_log a where a.id::text = i.id)$$, array['audit_a23'],
              '§11 audit_log: 24 meses (a retenção, como dono, consegue apagar)');
select set_eq($$select k from ids i where k like 'push%' and exists (select 1 from public.push_subscriptions p where p.id::text = i.id)$$, array['push_4'],
              '§11 push_subscriptions com ≥ 5 falhas apagadas');
select set_eq($$select user_id::text from private.deleted_accounts where user_id::text like '00000000-0000-4000-8000-0000000000%'$$,
              array['00000000-0000-4000-8000-000000000059'], '§11 tombstones: 60 dias');
select set_eq($$select public.app_today() - day from public.streak_reminders where user_id = tests.uid('P')$$, array[7], '§11 streak_reminders: 7 dias');
select set_eq($$select public.app_today() - day from public.ai_usage where user_id = tests.uid('P')$$, array[30], '§11 ai_usage: 30 dias');

-- ================================================================ claim_streak_reminder_targets (SR-DA-44, item K)
do $$
begin
  perform tests.sys_exec(format($q$update public.streaks set current = 3, longest = 3, last_active_date = public.app_today() - 1 where user_id in (%L, %L, %L, %L)$q$,
                                tests.uid('R1'), tests.uid('R4'), tests.uid('R5'), tests.uid('R6')));
  perform tests.sys_exec(format($q$update public.streaks set current = 3, longest = 3, last_active_date = public.app_today() where user_id = %L$q$, tests.uid('R2')));
  perform tests.sys_exec(format($q$update public.streaks set current = 0, longest = 3, last_active_date = public.app_today() - 1 where user_id = %L$q$, tests.uid('R3')));
  perform tests.sys_exec(format($q$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, failure_count) values
      (%1$L, 'https://fcm.googleapis.com/fcm/send/r1a', repeat('A', 87), repeat('b', 22), 0),
      (%1$L, 'https://fcm.googleapis.com/fcm/send/r1b', repeat('A', 87), repeat('b', 22), 4),
      (%2$L, 'https://fcm.googleapis.com/fcm/send/r2', repeat('A', 87), repeat('b', 22), 0),
      (%3$L, 'https://fcm.googleapis.com/fcm/send/r3', repeat('A', 87), repeat('b', 22), 0),
      (%4$L, 'https://fcm.googleapis.com/fcm/send/r4', repeat('A', 87), repeat('b', 22), 0),
      (%5$L, 'https://fcm.googleapis.com/fcm/send/r6', repeat('A', 87), repeat('b', 22), 5)$q$,
      tests.uid('R1'), tests.uid('R2'), tests.uid('R3'), tests.uid('R4'), tests.uid('R6')));
  perform tests.sys_exec(format('delete from public.push_subscriptions where user_id = %L', tests.uid('P')));
  perform tests.ban('R4');
end $$;
select tests.authenticate_as('R1');
select throws_ok($$select * from public.claim_streak_reminder_targets()$$, '42501', null, 'SR-DA-44 authenticated → 42501');
select tests.clear_auth();
select tests.authenticate_service();
create temp table claim1 as select * from public.claim_streak_reminder_targets();
create temp table claim2 as select * from public.claim_streak_reminder_targets();
select tests.clear_auth();
select results_eq($$select user_id, endpoint, current_streak from claim1 order by endpoint$$,
                  $$values (tests.uid('R1'), 'https://fcm.googleapis.com/fcm/send/r1a'::text, 3), (tests.uid('R1'), 'https://fcm.googleapis.com/fcm/send/r1b'::text, 3)$$,
                  'SR-DA-44 1ª chamada: só quem jogou ontem e não hoje, com sequência ≥ 1, sem ban e com push < 5 falhas (uma linha por inscrição)');
select is((select count(*) from claim2), 0::bigint, 'SR-DA-44 2ª chamada no mesmo dia não devolve ninguém');
select results_eq(format($$select count(*) from public.streak_reminders where user_id = %L and day = public.app_today()$$, tests.uid('R1')),
                  $$values (1::bigint)$$, 'item K reivindicação gravada em streak_reminders (user_id, dia de Brasília)');
select is((select count(*) from public.streak_reminders where user_id in (tests.uid('R2'), tests.uid('R3'), tests.uid('R4'), tests.uid('R5'), tests.uid('R6'))),
          0::bigint, 'item K não elegíveis não são reivindicados');

-- ================================================================ jobs (§11)
select results_eq($$select username::text, active from cron.job where jobname like 'bitenglish-%' order by jobname$$,
                  $$values ('postgres'::text, true), ('postgres'::text, true)$$, '§11 jobs ativos e executados como postgres');

select * from finish();
rollback;
