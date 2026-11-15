-- 04 · RLS do chat (chat_rooms, chat_members, messages, moderated_messages, blocks, profanity_terms)
-- × anon/dono/outro aluno/colega/admin/banido (modelo.md §6; SR-DA-14, 29, 34, 36, 38, 57)
begin;
\ir _helpers/helpers.psql
select * from no_plan();

do $$
declare
  v_m uuid;
begin
  perform tests.sys_exec('delete from public.classes');
  perform tests.sys_exec($q$delete from public.chat_rooms where kind = 'direct'$q$);
  perform tests.sys_exec('delete from public.messages');
  perform tests.create_user('A');
  perform tests.create_user('B');
  perform tests.create_user('C');
  perform tests.create_user('ADM');
  perform tests.create_user('BAN');
  perform tests.create_user('BLK');
  perform tests.make_admin('ADM');
  perform tests.create_class('Turma X', 'XRAY-2B3');
  perform tests.create_class('Turma Y', 'YANK-4C5');
  perform tests.add_member('A', 'Turma X');
  perform tests.add_member('C', 'Turma X');
  perform tests.add_member('BAN', 'Turma X');
  perform tests.add_member('B', 'Turma Y');
  perform tests.ban('BAN');
  perform tests.set('dm_ac', tests.dm_room('A', 'C')::text);
  perform tests.put_message(tests.general_room(), 'A', 'hello general');
  perform tests.put_message(tests.class_room('Turma X'), 'A', 'hello class X');
  perform tests.put_message(tests.class_room('Turma Y'), 'B', 'hello class Y');
  v_m := tests.put_message(tests.get('dm_ac')::uuid, 'A', 'segredo da DM');
  perform tests.set('dm_msg', v_m::text);
  perform tests.sys_exec(format('insert into public.moderated_messages (message_id, original_body, deleted_by) values (%L, %L, %L)',
                                v_m, 'texto original', tests.uid('ADM')));
end $$;

-- ================================================================ anon
select tests.authenticate_anon();
select throws_ok($$select count(*) from public.chat_rooms$$,         '42501', null, '§6 anon: chat_rooms → 42501');
select throws_ok($$select count(*) from public.chat_members$$,       '42501', null, '§6 anon: chat_members → 42501');
select throws_ok($$select count(*) from public.messages$$,           '42501', null, '§6 anon: messages → 42501');
select throws_ok($$select count(*) from public.moderated_messages$$, '42501', null, '§6 anon: moderated_messages → 42501');
select throws_ok($$select count(*) from public.blocks$$,             '42501', null, '§6 anon: blocks → 42501');
select throws_ok($$select count(*) from public.profanity_terms$$,    '42501', null, '§6 anon: profanity_terms → 42501');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'oi')$$, '42501', null, '§6 anon: INSERT messages → 42501');
select tests.clear_auth();

-- ================================================================ dono (A): geral + turma X + DM A↔C
select tests.authenticate_as('A');
select set_eq($$select id from public.chat_rooms$$, array[tests.general_room(), tests.class_room('Turma X'), tests.get('dm_ac')::uuid],
              '§6 dono: salas acessíveis = geral, sua turma, suas DMs');
select is((select count(*) from public.chat_members), 2::bigint, '§6 dono: membros das DMs de que participa');
select set_eq($$select body from public.messages$$, array['hello general', 'hello class X', 'segredo da DM'], '§6 dono: mensagens das salas acessíveis');
select is((select count(*) from public.moderated_messages), 0::bigint, '§6 dono: moderated_messages → 0 linhas (só admin)');
select is((select count(*) from public.profanity_terms), 0::bigint, 'SR-DA-57 aluno não lê profanity_terms (0 linhas)');
select throws_ok($$insert into public.messages (room_id, body, sender_id) values (tests.general_room(), 'forjada', tests.uid('B'))$$, '42501', null,
                 'SR-DA-14 INSERT em messages com sender_id → 42501 (coluna sem privilégio)');
select throws_ok($$insert into public.messages (room_id, body) values (tests.class_room('Turma Y'), 'invadindo')$$, 'P0001', 'CHAT_ROOM_FORBIDDEN',
                 'SR-DA-29 INSERT na sala de turma alheia → CHAT_ROOM_FORBIDDEN');
select throws_ok($$update public.messages set body = 'editada'$$, '42501', null, '§6 aluno não edita mensagens');
select throws_ok($$delete from public.messages$$, '42501', null, '§6 aluno não apaga mensagens');
select throws_ok($$insert into public.chat_rooms (kind, direct_key) values ('direct', tests.uid('A')::text || ':' || tests.uid('B')::text)$$, '42501', null,
                 'SR-DA-34 INSERT direto em chat_rooms → 42501');
select throws_ok($$insert into public.chat_members (room_id, user_id) values (tests.class_room('Turma Y'), auth.uid())$$, '42501', null,
                 'SR-DA-34 INSERT direto em chat_members → 42501');
select throws_ok($$insert into public.moderated_messages (message_id, original_body) values (tests.get('dm_msg')::uuid, 'x')$$, '42501', null,
                 '§6 aluno não escreve em moderated_messages');
select throws_ok($$insert into public.profanity_terms (term, lang) values ('teste', 'pt')$$, '42501', null, '§6 aluno não insere em profanity_terms (RLS)');
select is(tests.rowcount($$delete from public.profanity_terms$$), 0, '§6 aluno: DELETE profanity_terms → 0 linhas');
-- blocks: A bloqueia BLK
select lives_ok($$insert into public.blocks (blocked_id) values (tests.uid('BLK'))$$, 'SR-DA-38 dono cria bloqueio (blocker_id default auth.uid())');
select is((select count(*) from public.blocks), 1::bigint, 'SR-DA-38 dono vê o próprio bloqueio');
select throws_ok($$insert into public.blocks (blocked_id) values (tests.uid('BLK'))$$, '23505', null, 'erros §1 bloquear duas vezes → 23505');
select throws_ok($$insert into public.blocks (blocker_id, blocked_id) values (tests.uid('B'), tests.uid('C'))$$, '42501', null,
                 'SR-DA-14 bloqueio em nome de outro (blocker_id = B) → 42501');
select throws_ok($$insert into public.blocks (blocked_id) values (auth.uid())$$, '23514', null, '§5.14 bloquear a si mesmo → 23514');
select tests.clear_auth();

-- ================================================================ outro aluno (B): DM A↔C e turma X invisíveis
select tests.authenticate_as('B');
select set_eq($$select id from public.chat_rooms$$, array[tests.general_room(), tests.class_room('Turma Y')], '§6 outro aluno: só geral e a própria turma');
select is((select count(*) from public.chat_rooms where id = tests.get('dm_ac')::uuid), 0::bigint, 'SR-DA-36 B não vê a sala da DM A↔C');
select is((select count(*) from public.messages where room_id = tests.get('dm_ac')::uuid), 0::bigint, 'SR-DA-36 B não lê mensagens da DM A↔C');
select is((select count(*) from public.chat_members where room_id = tests.get('dm_ac')::uuid), 0::bigint, 'SR-DA-36 B não lê membros da DM A↔C');
select is((select count(*) from public.messages where room_id = tests.class_room('Turma X')), 0::bigint, 'SR-DA-36 B não lê mensagens da turma de A');
select is((select count(*) from public.chat_rooms where id = tests.class_room('Turma X')), 0::bigint, 'SR-DA-36 B não vê a sala da turma de A');
select ok(not public.can_access_room(tests.get('dm_ac')::uuid), '§6 can_access_room(DM alheia) = false');
select is((select count(*) from public.moderated_messages), 0::bigint, '§6 outro aluno: moderated_messages → 0');
select is((select count(*) from public.profanity_terms), 0::bigint, 'SR-DA-57 outro aluno: profanity_terms → 0');
select is((select count(*) from public.blocks), 0::bigint, '§6 outro aluno: não vê bloqueios alheios');
select throws_ok($$insert into public.messages (room_id, body) values (tests.get('dm_ac')::uuid, 'entrando na DM')$$, 'P0001', 'CHAT_ROOM_FORBIDDEN',
                 'SR-DA-29 INSERT em DM alheia → CHAT_ROOM_FORBIDDEN');
select tests.clear_auth();

-- ================================================================ colega de turma (C)
select tests.authenticate_as('C');
select set_eq($$select body from public.messages$$, array['hello general', 'hello class X', 'segredo da DM'], '§6 colega (C): geral, turma X e DM com A');
select tests.clear_auth();

-- ================================================================ bloqueado (BLK)
select tests.authenticate_as('BLK');
select is((select count(*) from public.blocks), 0::bigint, 'SR-DA-38 bloqueado não vê o bloqueio');
select is(tests.rowcount($$delete from public.blocks where blocked_id = auth.uid()$$), 0, 'SR-DA-38 bloqueado não apaga o bloqueio (0 linhas)');
select set_eq($$select id from public.chat_rooms$$, array[tests.general_room()], '§6 aluno sem turma/DM vê só a sala geral');
select tests.clear_auth();
-- filtrado pelos ids do teste: o E2E em paralelo deixa bloqueios próprios no banco local (O3-DA-03)
select is(tests.sys_count(format('select count(*) from public.blocks where blocker_id = %L and blocked_id = %L', tests.uid('A'), tests.uid('BLK'))),
          1::bigint, 'SR-DA-38 bloqueio continua existindo');
select tests.authenticate_as('A');
select is(tests.rowcount($$delete from public.blocks where blocked_id = tests.uid('BLK')$$), 1, 'SR-DA-38 dono desfaz o próprio bloqueio');
select tests.clear_auth();

-- ================================================================ admin: vê tudo
select tests.authenticate_as('ADM');
select is((select count(*) from public.chat_rooms), tests.sys_count('select count(*) from public.chat_rooms'), '§6 admin: todas as salas');
select is((select count(*) from public.chat_members), tests.sys_count('select count(*) from public.chat_members'), '§6 admin: todos os membros');
select is((select count(*) from public.messages), tests.sys_count('select count(*) from public.messages'), '§6 admin: todas as mensagens');
select is((select count(*) from public.moderated_messages), 1::bigint, '§6 admin: lê moderated_messages');
select is((select count(*) from public.blocks), tests.sys_count('select count(*) from public.blocks'), '§6 admin: lê todos os bloqueios');
select is((select count(*) from public.profanity_terms), tests.sys_count('select count(*) from public.profanity_terms'), '§6 admin: lê profanity_terms');
select throws_ok($$update public.messages set body = 'x'$$, '42501', null, '§6 admin: apagar/restaurar mensagem só via RPC');
select throws_ok($$insert into public.moderated_messages (message_id, original_body) values (tests.get('dm_msg')::uuid, 'x')$$, '42501', null,
                 '§5.13b admin: escrita em moderated_messages só via RPC');
select lives_ok($$insert into public.profanity_terms (term, lang) values ('Palavrão Novo', 'pt')$$, '§5.15 admin insere termo');
select is((select term from public.profanity_terms where term like 'palavrao%'), 'palavrao novo', '§5.15 termo gravado normalizado');
select is(tests.rowcount($$delete from public.profanity_terms where term = 'krl'$$), 1, '§5.15 admin apaga termo');
select tests.clear_auth();
select is(tests.sys_count(format($$select count(*) from public.audit_log where action = 'profanity_terms.delete' and actor_id = %L$$, tests.uid('ADM'))), 1::bigint,
          '§5.15 remoção de termo auditada');
select is(tests.sys_count(format($$select count(*) from public.audit_log where action = 'profanity_terms.insert' and actor_id = %L$$, tests.uid('ADM'))), 1::bigint,
          '§5.15 inserção de termo auditada');

-- ================================================================ banido: nenhuma sala
select tests.authenticate_as('BAN');
select is((select count(*) from public.chat_rooms), 0::bigint, 'SR-DA-36 banido não vê nenhuma sala (nem geral nem a turma)');
select is((select count(*) from public.messages), 0::bigint, 'SR-DA-36 banido não lê nenhuma mensagem');
select is((select count(*) from public.chat_members), 0::bigint, '§6 banido: chat_members → 0');
select throws_ok($$select * from public.get_my_chat_rooms()$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 get_my_chat_rooms do banido → ACCOUNT_BANNED');
select is((select count(*) from public.moderated_messages), 0::bigint, '§6 banido: moderated_messages → 0');
select is((select count(*) from public.profanity_terms), 0::bigint, '§6 banido: profanity_terms → 0');
select lives_ok($$insert into public.blocks (blocked_id) values (tests.uid('B'))$$, '§6 banido: blocks = aluno (cria o próprio bloqueio)');
select is((select count(*) from public.blocks), 1::bigint, '§6 banido: vê só o próprio bloqueio');
select throws_ok($$insert into public.messages (room_id, body) values (tests.general_room(), 'oi')$$, 'P0001', 'ACCOUNT_BANNED', 'D-A5 banido: INSERT messages → ACCOUNT_BANNED');
select tests.clear_auth();

select * from finish();
rollback;
