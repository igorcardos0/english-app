-- 22 · DMs (get_or_create_direct_room, get_my_chat_rooms), denúncias (report_message/user/content),
-- push (save_push_subscription) e cota de IA (consume_ai_quota)
-- (erros.md §2.5, §2.6; gamificacao.md §12.8 M-01..M-03; SR-DA-34, 37, 39, 43, 46, 48)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare k text;
begin
  perform tests.seed_content();
  perform tests.sys_exec('delete from public.classes');
  perform tests.sys_exec($q$delete from public.chat_rooms where kind = 'direct'$q$);
  perform tests.sys_exec($q$update public.settings set ai_daily_limit = 20$q$);
  foreach k in array array['A','B','C','X','Y','BAN','SUS','LIM','R1','R2','R3','P','Q','AI','ADM'] loop
    perform tests.create_user(k);
  end loop;
  for i in 1..11 loop perform tests.create_user('T' || i); end loop;
  perform tests.make_admin('ADM');
  perform tests.ban('BAN');
  perform tests.suspend('SUS');
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.add_member('A', 'Turma X');
  perform tests.create_class('Turma Y', 'YANK-4C5');
  perform tests.add_member('B', 'Turma Y');
  perform tests.sys_exec(format('insert into public.blocks (blocker_id, blocked_id) values (%L, %L), (%L, %L)',
                                tests.uid('A'), tests.uid('X'), tests.uid('Y'), tests.uid('A')));
  perform tests.set('msg_b', tests.put_message(tests.general_room(), 'B', 'mensagem ofensiva de B')::text);
  perform tests.set('msg_a', tests.put_message(tests.general_room(), 'A', 'mensagem de A')::text);
  perform tests.set('msg_y', tests.put_message(tests.class_room('Turma Y'), 'B', 'só para a turma Y')::text);
end $$;

-- ================================================================ get_or_create_direct_room
select tests.authenticate_as('A');
select tests.set('room_ab', public.get_or_create_direct_room(tests.uid('B'))::text);
select isnt(tests.get('room_ab'), null, 'SR-DA-34 A abre DM com B');
select is(public.get_or_create_direct_room(tests.uid('B'))::text, tests.get('room_ab'), 'SR-DA-34 2ª chamada do mesmo par → mesmo room_id');
select set_eq($$select user_id from public.chat_members where room_id = tests.get('room_ab')::uuid$$, array[tests.uid('A'), tests.uid('B')], '§5.12 DM com os 2 participantes');
select throws_ok($$select public.get_or_create_direct_room(auth.uid())$$, 'P0001', 'DM_SELF', 'erros §2.5 DM consigo mesmo → DM_SELF');
select throws_ok($$select public.get_or_create_direct_room(null)$$, 'P0001', 'INVALID_ARGUMENT', 'erros §2.5 alvo nulo → INVALID_ARGUMENT');
select throws_ok($$select public.get_or_create_direct_room(gen_random_uuid())$$, 'P0001', 'DM_UNAVAILABLE', 'SR-DA-34 alvo inexistente → DM_UNAVAILABLE');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('BAN'))$$, 'P0001', 'DM_UNAVAILABLE', 'SR-DA-34 alvo banido → o mesmo DM_UNAVAILABLE');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('X'))$$, 'P0001', 'DM_UNAVAILABLE', 'SR-DA-34 alvo que A bloqueou → o mesmo DM_UNAVAILABLE');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('Y'))$$, 'P0001', 'DM_UNAVAILABLE', 'SR-DA-34 alvo que bloqueou A → o mesmo DM_UNAVAILABLE');
select tests.clear_auth();
select is(tests.sys_value(format('select created_by::text from public.chat_rooms where id = %L', tests.get('room_ab'))), tests.uid('A')::text,
          'item H chat_rooms.created_by = quem abriu a DM');
select tests.authenticate_as('B');
select is(public.get_or_create_direct_room(tests.uid('A'))::text, tests.get('room_ab'), 'SR-DA-34 B → A devolve a mesma sala (direct_key ordenada)');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select throws_ok($$select public.get_or_create_direct_room(auth.uid())$$, 'P0001', 'ACCOUNT_BANNED', 'erros §2.5 ordem (D-A5): ACCOUNT_BANNED antes de DM_SELF');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('A'))$$, 'P0001', 'ACCOUNT_BANNED', 'erros §2.5 chamador banido → ACCOUNT_BANNED');
select tests.clear_auth();
select tests.authenticate_as('SUS');
select throws_ok($$select public.get_or_create_direct_room(gen_random_uuid())$$, 'P0001', 'CHAT_SUSPENDED', 'erros §2.5 ordem: CHAT_SUSPENDED antes de DM_UNAVAILABLE');
select tests.clear_auth();
select tests.authenticate_anon();
select throws_ok($$select public.get_or_create_direct_room(gen_random_uuid())$$, '42501', null, 'SR-DA-02 anon não executa get_or_create_direct_room');
select tests.clear_auth();
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.get_or_create_direct_room(gen_random_uuid())$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.5 sem sub → AUTH_REQUIRED');
select throws_ok($$select * from public.get_my_chat_rooms()$$, 'P0001', 'AUTH_REQUIRED', '§8 get_my_chat_rooms sem sub → AUTH_REQUIRED');
select throws_ok($$select public.report_user(gen_random_uuid(), 'spam', null)$$, 'P0001', 'AUTH_REQUIRED', 'erros §2.6 report sem sub → AUTH_REQUIRED');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/x', repeat('A', 87), repeat('b', 22), null)$$, 'P0001', 'AUTH_REQUIRED', '§8 push sem sub → AUTH_REQUIRED');
select throws_ok($$select public.consume_ai_quota()$$, 'P0001', 'AUTH_REQUIRED', '§8 consume_ai_quota sem sub → AUTH_REQUIRED');
select tests.clear_auth();

-- limite diário de novas DMs (item H)
select tests.authenticate_as('LIM');
select is((select count(*) from generate_series(1, 10) n where public.get_or_create_direct_room(tests.uid('T' || n)) is not null), 10::bigint,
          'SR-DA-34 10 novas DMs no dia → permitidas');
select throws_ok($$select public.get_or_create_direct_room(tests.uid('T11'))$$, 'P0001', 'DM_DAILY_LIMIT', 'SR-DA-34 11ª nova DM no dia → DM_DAILY_LIMIT');
select lives_ok($$select public.get_or_create_direct_room(tests.uid('T1'))$$, 'erros §2.5 reabrir DM existente não conta no limite');
select tests.clear_auth();
select tests.sys_exec(format($$update public.chat_rooms set created_at = (public.app_today()::timestamp at time zone 'America/Sao_Paulo') - interval '1 second' where created_by = %L$$, tests.uid('LIM')));
select tests.authenticate_as('LIM');
select lives_ok($$select public.get_or_create_direct_room(tests.uid('T11'))$$, '§2 DMs criadas ontem (Brasília) não contam no limite de hoje');
select tests.clear_auth();

-- get_my_chat_rooms
select tests.authenticate_as('A');
select results_eq($$select r.kind::text, r.title, r.other_user_id from public.get_my_chat_rooms() r order by r.kind$$,
                  $$values ('general'::text, 'Geral'::text, null::uuid), ('class'::text, 'Turma X'::text, null::uuid), ('direct'::text, 'Teste B'::text, tests.uid('B'))$$,
                  '§8 get_my_chat_rooms: geral, turma e DM com o outro participante');
select isnt((select last_message_at from public.get_my_chat_rooms() where kind = 'general'), null::timestamptz, '§8 get_my_chat_rooms traz a última mensagem');
select tests.clear_auth();

-- ================================================================ denúncias
select tests.authenticate_as('A');
select tests.set('rep1', public.report_message(tests.get('msg_b')::uuid, 'harassment', E'me ofendeu' || chr(8203))::text);
select isnt(tests.get('rep1'), null, 'SR-DA-37 report_message devolve o id');
select results_eq($$select reporter_id, reported_user_id, message_snapshot, details, status::text from public.reports where id = tests.get('rep1')::uuid$$,
                  $$select auth.uid(), tests.uid('B'), 'mensagem ofensiva de B'::text, 'me ofendeu'::text, 'open'::text$$,
                  'SR-DA-37/39 denúncia com reporter = auth.uid(), denunciado, snapshot do texto e detalhes limpos');
select throws_ok($$select public.report_message(tests.get('msg_b')::uuid, 'spam', null)$$, 'P0001', 'ALREADY_REPORTED', 'SR-DA-37 mesma mensagem 2× → ALREADY_REPORTED');
select throws_ok($$select public.report_message(tests.get('msg_a')::uuid, 'spam', null)$$, 'P0001', 'INVALID_ARGUMENT', '§8 denunciar a própria mensagem → INVALID_ARGUMENT');
select throws_ok($$select public.report_message(tests.get('msg_y')::uuid, 'spam', null)$$, 'P0001', 'NOT_FOUND', '§8 mensagem de sala inacessível → NOT_FOUND');
select throws_ok($$select public.report_message(gen_random_uuid(), 'spam', null)$$, 'P0001', 'NOT_FOUND', '§8 mensagem inexistente → NOT_FOUND');
select throws_ok($$select public.report_message(tests.get('msg_b')::uuid, null, null)$$, 'P0001', 'INVALID_ARGUMENT', '§8 motivo nulo → INVALID_ARGUMENT');
select lives_ok($$select public.report_user(tests.uid('B'), 'harassment', null)$$, 'SR-DA-37 denúncia de pessoa já denunciada por mensagem é permitida');
select throws_ok($$select public.report_user(tests.uid('B'), 'spam', null)$$, 'P0001', 'ALREADY_REPORTED', 'SR-DA-37 mesma pessoa 2× → ALREADY_REPORTED');
select throws_ok($$select public.report_user(auth.uid(), 'spam', null)$$, 'P0001', 'INVALID_ARGUMENT', '§8 denunciar a si mesmo → INVALID_ARGUMENT');
select throws_ok($$select public.report_user(gen_random_uuid(), 'spam', null)$$, 'P0001', 'NOT_FOUND', '§8 pessoa inexistente → NOT_FOUND');
select throws_ok($$select public.report_user(tests.uid('C'), 'spam', repeat('x', 501))$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-46 detalhes > 500 → INVALID_ARGUMENT');
-- conteúdo
select isnt(public.report_content(tests.word('tw01'), null, null, null, 'typo', 'grafia'), null, 'SR-DA-46 report_content de palavra publicada');
select isnt(public.report_content(null, tests.sentence('ts11'), tests.stage('l1-s01'), 'memory', 'bad_example', null), null, 'SR-DA-46 report_content com vários alvos');
select throws_ok($$select public.report_content(tests.word('tw40'), null, null, null, 'typo', null)$$, 'P0001', 'NOT_FOUND', 'SR-DA-46 palavra não publicada → NOT_FOUND');
select throws_ok($$select public.report_content(null, null, null, 'xadrez', 'typo', null)$$, 'P0001', 'NOT_FOUND', 'SR-DA-46 jogo inexistente → NOT_FOUND');
select throws_ok($$select public.report_content(null, null, null, null, 'typo', null)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-46 sem alvo → INVALID_ARGUMENT');
select throws_ok($$select public.report_content(tests.word('tw01'), null, null, null, 'typo', repeat('x', 501))$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-46 501 caracteres → INVALID_ARGUMENT');
select tests.clear_auth();
select tests.sys_exec($$insert into public.sentences (key, stage_id, position, en, pt, published) values ('ts31', tests.stage('l1-s03'), 1, 'Hidden', 'Oculta', true)$$);
select tests.authenticate_as('A');
select is((select count(*) from public.stages where id = tests.stage('l2-s01')) + (select count(*) from public.sentences where key = 'ts31'), 0::bigint,
          'fixture: etapa de nível não publicado e frase de etapa não publicada são invisíveis ao aluno (RLS)');
select throws_ok($$select public.report_content(null, null, tests.stage('l2-s01'), null, 'typo', null)$$, 'P0001', 'NOT_FOUND',
                 'erros §2.1 report_content de etapa invisível (published, mas nível não publicado) → NOT_FOUND');
select throws_ok($$select public.report_content(null, tests.sentence('ts31'), null, null, 'typo', null)$$, 'P0001', 'NOT_FOUND',
                 'erros §2.1 report_content de frase invisível (published, mas etapa não publicada) → NOT_FOUND');
select tests.clear_auth();
-- snapshot sobrevive à retenção e é lido pelo admin (SR-DA-39)
delete from public.messages where id = tests.get('msg_b')::uuid;
select tests.authenticate_as('ADM');
select results_eq($$select message_id, message_snapshot from public.reports where id = tests.get('rep1')::uuid$$,
                  $$values (null::uuid, 'mensagem ofensiva de B'::text)$$, 'SR-DA-39 mensagem apagada pela retenção: denúncia mantém o snapshot (lido pelo admin)');
select tests.clear_auth();

-- limites: 10/hora e 30/dia somando reports + content_reports
select tests.sys_exec(format($$insert into public.reports (reporter_id, reason, message_snapshot, created_at)
                               select %L, 'spam', 'snap', now() - interval '10 minutes' from generate_series(1, 5)$$, tests.uid('R1')));
select tests.sys_exec(format($$insert into public.content_reports (reporter_id, game_type, reason, created_at)
                               select %L, 'memory', 'typo', now() - interval '10 minutes' from generate_series(1, 4)$$, tests.uid('R1')));
select tests.authenticate_as('R1');
select lives_ok($$select public.report_user(tests.uid('B'), 'spam', null)$$, 'SR-DA-37 10ª denúncia na hora (somando conteúdo) → permitida');
select throws_ok($$select public.report_user(tests.uid('C'), 'spam', null)$$, 'P0001', 'REPORT_RATE_LIMITED', 'SR-DA-37 11ª na hora → REPORT_RATE_LIMITED');
select throws_ok($$select public.report_content(tests.word('tw01'), null, null, null, 'typo', null)$$, 'P0001', 'REPORT_RATE_LIMITED', 'SR-DA-46 report_content segue o mesmo limite');
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.reports (reporter_id, reason, message_snapshot, created_at)
                               select %L, 'spam', 'snap', public.app_today()::timestamp at time zone 'America/Sao_Paulo' from generate_series(1, 30)$$, tests.uid('R2')));
select tests.authenticate_as('R2');
select throws_ok($$select public.report_user(tests.uid('B'), 'spam', null)$$, 'P0001', 'REPORT_RATE_LIMITED', 'SR-DA-37 31ª denúncia no dia (Brasília) → REPORT_RATE_LIMITED');
select tests.clear_auth();
select tests.sys_exec(format($$insert into public.reports (reporter_id, reason, message_snapshot, created_at)
                               select %L, 'spam', 'snap', (public.app_today()::timestamp at time zone 'America/Sao_Paulo') - interval '2 hours' from generate_series(1, 30)$$, tests.uid('R3')));
select tests.authenticate_as('R3');
select lives_ok($$select public.report_user(tests.uid('B'), 'spam', null)$$, '§2 denúncias de ontem (Brasília, > 1 h) não contam');
select tests.clear_auth();

-- ================================================================ push (SR-DA-43)
select tests.authenticate_as('P');
select tests.set('push1', public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc', repeat('A', 87), repeat('b', 22), 'Chrome')::text);
select isnt(tests.get('push1'), null, 'SR-DA-43 inscrição FCM aceita');
select lives_ok($$select public.save_push_subscription('https://updates.push.services.mozilla.com/wpush/v2/x', repeat('A', 87), repeat('b', 22), null)$$, 'SR-DA-43 Mozilla aceito');
select lives_ok($$select public.save_push_subscription('https://web.push.apple.com/QGx', repeat('A', 87), repeat('b', 22), null)$$, 'SR-DA-43 *.push.apple.com aceito');
select lives_ok($$select public.save_push_subscription('https://wns2-par02p.notify.windows.com/w/?token=x', repeat('A', 87), repeat('b', 22), null)$$, 'SR-DA-43 *.notify.windows.com aceito');
select throws_ok($$select public.save_push_subscription('http://fcm.googleapis.com/fcm/send/x', repeat('A', 87), repeat('b', 22), null)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-43 http:// → INVALID_ARGUMENT');
select throws_ok($$select public.save_push_subscription('https://127.0.0.1/x', repeat('A', 87), repeat('b', 22), null)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-43 https://127.0.0.1 → INVALID_ARGUMENT');
select throws_ok($$select public.save_push_subscription('https://evil.example/x', repeat('A', 87), repeat('b', 22), null)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-43 host fora da allow-list → INVALID_ARGUMENT');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com.evil.io/x', repeat('A', 87), repeat('b', 22), null)$$, 'P0001', 'INVALID_ARGUMENT', 'SR-DA-43 sufixo enganoso → INVALID_ARGUMENT');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/y', 'curta', repeat('b', 22), null)$$, 'P0001', 'INVALID_ARGUMENT', '§8 p256dh inválida → INVALID_ARGUMENT');
select is(public.save_push_subscription('https://fcm.googleapis.com/fcm/send/abc', repeat('C', 87), repeat('d', 22), 'Chrome 2')::text, tests.get('push1'),
          '§5.21 upsert por endpoint mantém o id');
select is((select count(*) from generate_series(1, 3) n where public.save_push_subscription('https://fcm.googleapis.com/fcm/send/n' || n, repeat('A', 87), repeat('b', 22), null) is not null),
          3::bigint, 'fixture: mais 3 inscrições (7 tentativas no total)');
select is((select count(*) from public.push_subscriptions), 5::bigint, 'SR-DA-43 no máximo 5 inscrições por usuário');
select is((select count(*) from public.push_subscriptions where endpoint = 'https://fcm.googleapis.com/fcm/send/n3'), 1::bigint, '§5.21 a inscrição atual é mantida');
select tests.clear_auth();

-- ================================================================ cota de IA (M-01..M-03)
select tests.authenticate_as('AI');
select is((select array_agg(public.consume_ai_quota() order by n) from generate_series(1, 21) n),
          array_fill(true, array[20]) || false, 'M-01 21 chamadas no dia: 20 × true, 21ª false');
select is((select count from public.ai_usage where day = tests.today()), 20::smallint, 'M-01 / SR-DA-48 ai_usage.count fica em 20');
select tests.clear_auth();
select tests.authenticate_as('ADM');
select lives_ok($$select public.admin_update_settings('{"ai_daily_limit": 25}')$$, 'M-03 admin eleva o limite para 25');
select tests.clear_auth();
select tests.authenticate_as('AI');
select ok(public.consume_ai_quota(), 'M-03 limite elevado depois de esgotar → próxima chamada true');
select tests.clear_auth();
select tests.authenticate_as('BAN');
select throws_ok($$select public.consume_ai_quota()$$, 'P0001', 'ACCOUNT_BANNED', 'M-02 aluno banido → ACCOUNT_BANNED');
select tests.clear_auth();

-- ================================================================ correções do lead (O5)
-- banido não cria denúncias (SR-DA-21)
select tests.authenticate_as('BAN');
select throws_ok($$select public.report_user(tests.uid('B'), 'spam', null)$$, 'P0001', 'ACCOUNT_BANNED', 'O5 / SR-DA-21 banido → report_user ACCOUNT_BANNED');
select throws_ok($$select public.report_content(null, null, null, 'memory', 'other', null)$$, 'P0001', 'ACCOUNT_BANNED', 'O5 / SR-DA-21 banido → report_content ACCOUNT_BANNED');
select tests.clear_auth();
-- admin lê DMs para moderar, mas não escreve em DM de terceiros
select tests.authenticate_as('ADM');
select ok(public.can_access_room(tests.get('room_ab')::uuid), 'O5 admin acessa (lê) a DM A↔B');
select throws_ok(format($q$insert into public.messages (room_id, body) values (%L, 'hello')$q$, tests.get('room_ab')), 'P0001', 'CHAT_ROOM_FORBIDDEN',
                 'O5 admin não escreve em DM de terceiros → CHAT_ROOM_FORBIDDEN');
select lives_ok(format($q$insert into public.messages (room_id, body) values (%L, 'Welcome everyone')$q$, tests.general_room()),
                'O5 admin continua escrevendo na sala geral');
select tests.clear_auth();

select * from finish();
rollback;
