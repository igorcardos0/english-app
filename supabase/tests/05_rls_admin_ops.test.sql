-- 05 · RLS de operação/moderação (settings, bans, reports, content_reports, audit_log, push_subscriptions,
-- streak_reminders, ai_usage, private.deleted_accounts) × anon/dono/outro aluno/admin/banido/service_role
-- (modelo.md §5.17–§5.22, §6; SR-DA-13, 15, 37, 43, 46, 47, 48)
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
  perform tests.sys_exec(format('insert into public.streak_reminders (user_id, day) values (%L, public.app_today())', tests.uid('A')));
end $$;

-- estado: denúncia de A contra B, reporte de conteúdo de A, inscrição push de A, uso de IA de A e B, ban de BAN (auditado)
select tests.authenticate_as('A');
select isnt(public.report_user(tests.uid('B'), 'spam', 'me mandou spam'), null, 'fixture: A denuncia B');
select isnt(public.report_content(tests.word('tw01'), null, null, null, 'typo', 'erro de grafia'), null, 'fixture: A reporta conteúdo');
select isnt(public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc123', repeat('A', 87), repeat('b', 22), 'Firefox'), null, 'fixture: A salva push');
select ok(public.consume_ai_quota(), 'fixture: A usa a cota de IA');
select tests.clear_auth();
select tests.authenticate_as('B');
select ok(public.consume_ai_quota(), 'fixture: B usa a cota de IA');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_ban_user(tests.uid('BAN'), 'spam')$$, 'fixture: admin bane BAN');
select tests.clear_auth();

-- ================================================================ anon
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.settings$$,           '42501', null, '§6 anon: settings → 42501');
select throws_ok($$select count(*) from public.bans$$,               '42501', null, '§6 anon: bans → 42501');
select throws_ok($$select count(*) from public.reports$$,            '42501', null, '§6 anon: reports → 42501');
select throws_ok($$select count(*) from public.content_reports$$,    '42501', null, '§6 anon: content_reports → 42501');
select throws_ok($$select count(*) from public.audit_log$$,          '42501', null, '§6 anon: audit_log → 42501');
select throws_ok($$select count(*) from public.push_subscriptions$$, '42501', null, '§6 anon: push_subscriptions → 42501');
select throws_ok($$select count(*) from public.streak_reminders$$,   '42501', null, '§6 anon: streak_reminders → 42501');
select throws_ok($$select count(*) from public.ai_usage$$,           '42501', null, '§6 anon: ai_usage → 42501');
select throws_ok($$select count(*) from private.deleted_accounts$$,  '42501', null, '§6 anon: private.deleted_accounts → 42501');
select tests.clear_auth();

-- ================================================================ dono (A)
select tests.authenticate_as('A');
select is((select count(*) from public.settings), 1::bigint, 'SR-DA-47 aluno lê settings (colunas públicas por desenho)');
select throws_ok($$update public.settings set xp_daily_cap = 2000$$, '42501', null, 'SR-DA-47 aluno: UPDATE settings → 42501');
select is((select count(*) from public.bans), 0::bigint, '§6 dono sem ban: bans → 0 linhas');
select throws_ok($$insert into public.bans (user_id, kind, reason) values (tests.uid('B'), 'ban', 'x')$$, '42501', null, 'SR-DA-13 aluno: INSERT bans → 42501');
select is((select count(*) from public.reports), 1::bigint, 'SR-DA-37 dono lê a denúncia que fez');
select throws_ok($$insert into public.reports (reporter_id, reported_user_id, reason) values (auth.uid(), tests.uid('B'), 'spam')$$, '42501', null,
                 'SR-DA-13 aluno: INSERT direto em reports → 42501');
select throws_ok($$update public.reports set status = 'resolved', resolved_at = now()$$, '42501', null, 'SR-DA-13 aluno: UPDATE reports → 42501');
select is((select count(*) from public.content_reports), 1::bigint, 'SR-DA-46 dono lê o próprio reporte de conteúdo');
select throws_ok($$insert into public.content_reports (reporter_id, word_id, reason) values (auth.uid(), tests.word('tw02'), 'typo')$$, '42501', null,
                 'SR-DA-13 aluno: INSERT direto em content_reports → 42501');
select is((select count(*) from public.audit_log), 0::bigint, '§6 aluno não lê audit_log (0 linhas)');
select throws_ok($$insert into public.audit_log (action, target_type) values ('user.ban', 'user')$$, '42501', null, 'SR-DA-15 aluno: INSERT audit_log → 42501');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'SR-DA-43 dono lê a própria inscrição push');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key) values (auth.uid(), 'https://evil.example/x', repeat('A', 87), repeat('b', 22))$$,
                 '42501', null, 'SR-DA-43 INSERT direto em push_subscriptions → 42501 (só via RPC)');
select throws_ok($$update public.push_subscriptions set endpoint = 'https://evil.example/x'$$, '42501', null, 'SR-DA-43 UPDATE direto em push_subscriptions → 42501');
select throws_ok($$select count(*) from public.streak_reminders$$, '42501', null, '§6 dono: streak_reminders → 42501');
select is((select count(*) from public.ai_usage), 1::bigint, 'SR-DA-48 dono lê a própria linha de ai_usage');
select throws_ok($$update public.ai_usage set count = 0$$, '42501', null, 'SR-DA-48 UPDATE ai_usage → 42501');
select throws_ok($$select count(*) from private.deleted_accounts$$, '42501', null, '§5.22 dono: private.deleted_accounts → 42501');
select tests.clear_auth();

-- ================================================================ outro aluno (B = denunciado)
select tests.authenticate_as('B');
select is((select count(*) from public.reports), 0::bigint, 'SR-DA-37 denunciado não vê a denúncia');
select is((select count(*) from public.content_reports), 0::bigint, 'SR-DA-46 B não lê reporte de conteúdo de A');
select is((select count(*) from public.push_subscriptions), 0::bigint, 'SR-DA-43 B não lê a inscrição push de A');
select is(tests.rowcount($$delete from public.push_subscriptions$$), 0, 'SR-DA-43 B não apaga a inscrição push de A (0 linhas)');
select is((select count(*) from public.ai_usage where user_id = tests.uid('A')), 0::bigint, 'SR-DA-48 B não lê ai_usage de A');
select is((select count(*) from public.bans where user_id = tests.uid('BAN')), 0::bigint, '§6 B não lê ban de outro aluno');
select is((select count(*) from public.settings), 1::bigint, '§6 outro aluno lê settings');
select is((select count(*) from public.audit_log), 0::bigint, '§6 outro aluno: audit_log → 0');
select throws_ok($$select count(*) from public.streak_reminders$$, '42501', null, '§6 outro aluno: streak_reminders → 42501');
select throws_ok($$select count(*) from private.deleted_accounts$$, '42501', null, '§6 outro aluno: private.deleted_accounts → 42501');
select tests.clear_auth();

-- ================================================================ admin
select tests.authenticate_as('ADM');
select is((select count(*) from public.bans), tests.sys_count('select count(*) from public.bans'), '§6 admin: lê todos os bans');
select is((select count(*) from public.settings), 1::bigint, '§6 admin: lê settings');
select is((select count(*) from public.reports), tests.sys_count('select count(*) from public.reports'), '§6 admin: lê todas as denúncias');
select is((select count(*) from public.content_reports), tests.sys_count('select count(*) from public.content_reports'), '§6 admin: lê todos os reportes de conteúdo');
select is((select count(*) from public.audit_log), tests.sys_count('select count(*) from public.audit_log'), '§6 admin: lê audit_log');
select is((select count(*) from public.push_subscriptions), 0::bigint, '§6 admin não lê chaves push (0 linhas)');
select is((select count(*) from public.ai_usage), tests.sys_count('select count(*) from public.ai_usage'), '§6 admin: lê todo ai_usage');
select throws_ok($$select count(*) from public.streak_reminders$$, '42501', null, '§6 admin: streak_reminders → 42501');
select throws_ok($$update public.settings set xp_daily_cap = 2000$$, '42501', null, '§6 admin: settings só via admin_update_settings');
select throws_ok($$update public.bans set revoked_at = now()$$, '42501', null, '§6 admin: bans só via RPC');
select throws_ok($$update public.audit_log set action = 'x.y'$$, '42501', null, 'SR-DA-15 admin: UPDATE audit_log → 42501');
select throws_ok($$delete from public.audit_log$$, '42501', null, 'SR-DA-15 admin: DELETE audit_log → 42501');
select throws_ok($$select count(*) from private.deleted_accounts$$, '42501', null, '§5.22 admin: private.deleted_accounts → 42501');
select tests.clear_auth();

-- ================================================================ banido
select tests.authenticate_as('BAN');
select is((select count(*) from public.bans), 1::bigint, '§6 banido: lê o próprio ban');
select is((select count(*) from public.settings), 1::bigint, '§6 banido: lê settings');
select is((select count(*) from public.reports), 0::bigint, '§6 banido: = aluno (só as que fez)');
select is((select count(*) from public.audit_log), 0::bigint, '§6 banido: audit_log → 0');
select is((select count(*) from public.content_reports), 0::bigint, '§6 banido: content_reports → só os próprios (0)');
select is((select count(*) from public.push_subscriptions), 0::bigint, '§6 banido: push_subscriptions → só as próprias (0)');
select is((select count(*) from public.ai_usage), 0::bigint, '§6 banido: ai_usage → só a própria (0)');
select throws_ok($$select count(*) from public.streak_reminders$$, '42501', null, '§6 banido: streak_reminders → 42501');
select throws_ok($$select count(*) from private.deleted_accounts$$, '42501', null, '§6 banido: private.deleted_accounts → 42501');
select throws_ok($$select public.consume_ai_quota()$$, 'P0001', 'ACCOUNT_BANNED', 'M-02 banido consome IA → ACCOUNT_BANNED');
select tests.clear_auth();

-- ================================================================ service_role e postgres: audit_log append-only (SR-DA-15)
-- ids existentes antes (e não count(*) global: o E2E em paralelo grava auditoria no mesmo banco local — O3-DA-03)
create temp table audit_before on commit drop as select id from public.audit_log;
select tests.authenticate_service();
select throws_ok($$update public.audit_log set action = 'x.y'$$, '42501', null, 'SR-DA-15 service_role: UPDATE audit_log → 42501');
select throws_ok($$delete from public.audit_log$$, '42501', null, 'SR-DA-15 service_role: DELETE audit_log → 42501');
select throws_ok($$truncate public.audit_log$$, '42501', null, 'SR-DA-15 service_role: TRUNCATE audit_log → 42501');
select throws_ok($$insert into public.audit_log (action, target_type) values ('x.y', 'x')$$, '42501', null, 'SR-DA-15 service_role: INSERT audit_log → 42501');
select tests.clear_auth();
select throws_ok($$update public.audit_log set action = 'x.y'$$, 'P0001', 'AUDIT_LOG_IMMUTABLE', 'SR-DA-15 trigger recusa UPDATE até para o dono');
select is_empty($$select id from audit_before except select id from public.audit_log$$, 'SR-DA-15 nenhuma linha apagada (ids de antes continuam)');
select is_empty($$select id from public.audit_log where action = 'x.y'$$, 'SR-DA-15 nenhuma linha alterada ou inserida (x.y)');

select * from finish();
rollback;
