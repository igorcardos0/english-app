-- =====================================================================================
-- BitEnglish · 20261101120000_content_games.sql  (O1-DA-02.1 — conteudo.md §13 P7 e P8)
-- Cruzadas pré-geradas e compatibilidade etapa × jogo calculada no servidor.
--   1. game_types.min_apt        "mín. para sortear" (conteudo.md §7), expand: nullable → update → not null.
--   2. stage_crossword_entries   layout pré-gerado das cruzadas por etapa (gravado pelo content/import.ts).
--   3. stage_crossword_layout()  interna: layout válido em jsonb, ou null (regras a..f abaixo).
--   4. stage_game_compat()       interna, set-based: aptidão por etapa × jogo ativo (regras de conteudo.md §7,
--                                iguais às do validador TypeScript).
--   5. get_stage_content()       + compatible_games, suggested_games, crossword; game_types[] + apt/min_apt/compatible.
--   6. get_study_path()          + stages[].compatible_games.
-- Aditiva: nenhuma tabela/coluna existente é removida; as 2 RPCs mantêm assinatura, erros e campos atuais.
--
-- Rollback (ainda não há deploy; em produção, numa migration nova):
--   drop function public.stage_game_compat(uuid[]);
--   drop function public.stage_crossword_layout(uuid);
--   recriar get_stage_content(uuid) e get_study_path() a partir de 20261029120600_functions_game.sql
--     (create or replace mantém os GRANTs; conferir com o teste 00_schema_privileges);
--   drop table public.stage_crossword_entries;   -- some com o trigger e as policies
--   alter table public.game_types drop column min_apt;
-- =====================================================================================

set lock_timeout = '5s';

-- -------------------------------------------------------------------------------------
-- 1) game_types.min_apt (12 linhas; expand → backfill → not null na mesma migration)
-- -------------------------------------------------------------------------------------
alter table public.game_types
  add column min_apt smallint constraint game_types_min_apt_range check (min_apt between 1 and 30);

update public.game_types g
   set min_apt = v.min_apt
  from (values
    ('memory', 6), ('word_search', 4), ('hangman', 4), ('scramble', 4), ('match_pairs', 5), ('quick_quiz', 4),
    ('fill_blank', 3), ('picture_word', 4), ('crossword', 5), ('sentence_order', 3), ('true_false', 4),
    ('type_translation', 4)
  ) as v(code, min_apt)
 where g.code = v.code;

alter table public.game_types alter column min_apt set not null;

comment on column public.game_types.min_apt is
  'Mín. para sortear (conteudo.md §7): a etapa é compatível com o jogo quando o nº de itens aptos ≥ min_apt '
  '(apt calculado por stage_game_compat). Regra de conteúdo; o antifraude usa min_items/max_items.';

-- -------------------------------------------------------------------------------------
-- 2) stage_crossword_entries
-- -------------------------------------------------------------------------------------
create table public.stage_crossword_entries (
  stage_id   uuid     not null,
  word_id    uuid     not null,
  number     smallint not null,
  direction  text     not null,
  start_row  smallint not null,
  start_col  smallint not null,
  created_at timestamptz not null default now(),
  constraint stage_crossword_entries_pkey primary key (stage_id, word_id),
  constraint stage_crossword_entries_stage_word_fkey foreign key (stage_id, word_id)
    references public.stage_words (stage_id, word_id) on delete cascade,
  constraint stage_crossword_entries_number_direction_key unique (stage_id, number, direction),
  constraint stage_crossword_entries_start_key unique (stage_id, start_row, start_col, direction),
  constraint stage_crossword_entries_direction_check check (direction in ('across', 'down')),
  constraint stage_crossword_entries_number_range check (number between 1 and 30),
  constraint stage_crossword_entries_start_range check (start_row between 0 and 6 and start_col between 0 and 6)
);
comment on table public.stage_crossword_entries is
  'Layout pré-gerado das palavras cruzadas por etapa (P7; design crossword.md: 5–7 palavras em ≤ 7 × 7). '
  'Gravado pelo content/import.ts (apaga/insere por etapa; sem updated_at). Validade conferida em tempo de leitura '
  'por stage_crossword_layout(): edição posterior do admin que quebre o cruzamento torna a etapa incompatível com crossword.';
comment on column public.stage_crossword_entries.number is 'Número da cruzada (1..30), em ordem de leitura; across e down podem repetir o número.';
comment on column public.stage_crossword_entries.direction is 'across (horizontal) | down (vertical).';
comment on column public.stage_crossword_entries.start_row is 'Linha da 1ª letra, base 0 (0..6).';
comment on column public.stage_crossword_entries.start_col is 'Coluna da 1ª letra, base 0 (0..6).';
-- Índices: a PK (stage_id, word_id) atende a leitura por etapa e a cascata vinda de stage_words; nenhum índice extra.

create trigger stage_crossword_entries_audit
  after insert or update or delete on public.stage_crossword_entries
  for each row execute function public.content_audit();

-- RLS: igual a stage_words (etapa e nível publicados e palavra publicada; admin lê e escreve).
alter table public.stage_crossword_entries enable row level security;

create policy stage_crossword_entries_select_visible_or_admin on public.stage_crossword_entries
  for select to authenticated
  using (
    (
      exists (
        select 1 from public.stages s join public.levels l on l.id = s.level_id
        where s.id = stage_crossword_entries.stage_id and s.published and l.published
      )
      and exists (select 1 from public.words w where w.id = stage_crossword_entries.word_id and w.published)
    )
    or (select public.is_admin())
  );
create policy stage_crossword_entries_admin_insert on public.stage_crossword_entries
  for insert to authenticated with check ((select public.is_admin()));
create policy stage_crossword_entries_admin_update on public.stage_crossword_entries
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy stage_crossword_entries_admin_delete on public.stage_crossword_entries
  for delete to authenticated using ((select public.is_admin()));

-- -------------------------------------------------------------------------------------
-- 3) stage_crossword_layout (interna). Válido quando todas valem:
--   a) 5 ≤ nº de entries ≤ 7;
--   b) toda palavra publicada, en ~ ^[A-Za-z]+$ e 3 ≤ char_length(en) ≤ 7;
--   c) cabe em 7 × 7 (across: start_col + len ≤ 7; down: start_row + len ≤ 7);
--   d) cada célula usada por no máximo 1 entry por direção;
--   e) entries que compartilham uma célula têm a mesma letra ali (upper);
--   f) toda entry cruza pelo menos 1 outra.
-- SECURITY INVOKER: só é chamada por funções SECURITY DEFINER (dono postgres); sem EXECUTE para os papéis da API.
-- -------------------------------------------------------------------------------------
create or replace function public.stage_crossword_layout(p_stage_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with e as (
    select ce.word_id, ce.number, ce.direction, ce.start_row, ce.start_col, w.en, w.published,
           char_length(w.en) as len
      from public.stage_crossword_entries ce
      join public.words w on w.id = ce.word_id
     where ce.stage_id = p_stage_id
  ), cells as (
    select e.word_id, e.direction,
           e.start_row + case when e.direction = 'down' then i.k else 0 end as r,
           e.start_col + case when e.direction = 'across' then i.k else 0 end as c,
           upper(substr(e.en, i.k + 1, 1)) as ch
      from e
     cross join lateral generate_series(0, e.len - 1) as i(k)
  ), crossing as (
    select distinct c1.word_id
      from cells c1
      join cells c2 on c2.r = c1.r and c2.c = c1.c and c2.word_id <> c1.word_id
  )
  select case
    when (select count(*) from e) between 5 and 7                                                          -- a
     and not exists (select 1 from e
                      where not (e.published and e.en ~ '^[A-Za-z]+$' and e.len between 3 and 7))            -- b
     and not exists (select 1 from e
                      where (e.direction = 'across' and e.start_col + e.len > 7)
                         or (e.direction = 'down' and e.start_row + e.len > 7))                              -- c
     and not exists (select 1 from cells group by cells.r, cells.c, cells.direction having count(*) > 1)     -- d
     and not exists (select 1 from cells group by cells.r, cells.c having count(distinct cells.ch) > 1)     -- e
     and (select count(*) from crossing) = (select count(*) from e)                                         -- f
    then jsonb_build_object(
      'rows', (select max(cells.r) + 1 from cells),
      'cols', (select max(cells.c) + 1 from cells),
      'entries', (select jsonb_agg(jsonb_build_object(
                           'word_id', e.word_id, 'number', e.number, 'direction', e.direction,
                           'start_row', e.start_row, 'start_col', e.start_col, 'length', e.len)
                         order by e.direction = 'down', e.number)
                    from e))
  end;
$$;
comment on function public.stage_crossword_layout(uuid) is
  'Interno: layout das cruzadas da etapa {rows, cols, entries[word_id, number, direction, start_row, start_col, length]} '
  '(across antes de down, por number) se válido (5..7 entries; palavras publicadas A–Z 3..7; cabe em 7 × 7; 1 entry por '
  'célula e direção; letras iguais nos cruzamentos; toda entry cruza outra); senão null.';

-- -------------------------------------------------------------------------------------
-- 4) stage_game_compat (interna, set-based). Uma linha por etapa pedida × jogo ativo.
--    Itens = palavras publicadas ligadas à etapa (stage_words) e frases publicadas da etapa.
--    Regras = conteudo.md §7 (iguais às do validador TypeScript). Etapa inexistente → apt 0 em todos.
-- -------------------------------------------------------------------------------------
create or replace function public.stage_game_compat(p_stage_ids uuid[])
returns table (stage_id uuid, game_type text, sort_order smallint, apt integer, min_apt smallint, compatible boolean)
language sql
stable
set search_path = ''
as $$
  with s as (
    select distinct u.id as stage_id
      from unnest(p_stage_ids) as u(id)
     where u.id is not null
  ), w as (
    select sw.stage_id,
           wd.pt,
           char_length(wd.en) as len_en,
           char_length(wd.pt) as len_pt,
           wd.en ~ '^[A-Za-z]+$' as letters,
           (select count(distinct x.ch) from regexp_split_to_table(lower(wd.en), '') as x(ch)) as distinct_letters,
           wd.emoji is not null as has_emoji,
           char_length(wd.example_en) <= 80
             and regexp_count(
                   wd.example_en,
                   '(?<![A-Za-z])' || regexp_replace(wd.en, '([](){}.*+?^$|\\[])', '\\\1', 'g') || '(?![A-Za-z])',
                   1, 'i') = 1 as fill_ok
      from s
      join public.stage_words sw on sw.stage_id = s.stage_id
      join public.words wd on wd.id = sw.word_id
     where wd.published
  ), wc as (
    select w.stage_id,
           count(*) filter (where w.len_en <= 12 and w.len_pt <= 12)                                 as memory,
           count(*) filter (where w.letters and w.len_en between 3 and 7)                            as word_search,
           count(*) filter (where w.letters and w.len_en between 3 and 10)                           as hangman,
           count(*) filter (where w.letters and w.len_en between 3 and 8 and w.distinct_letters >= 2) as scramble,
           count(distinct lower(w.pt)) filter (where w.len_en <= 16 and w.len_pt <= 16)              as match_pairs,
           count(*) filter (where w.len_en <= 24 and w.len_pt <= 24)                                 as quick_quiz,
           count(*) filter (where w.fill_ok)                                                         as fill_blank,
           count(*) filter (where w.has_emoji and w.len_en <= 16)                                    as picture_word,
           count(*) filter (where w.len_en <= 24 and w.len_pt <= 24)                                 as true_false,
           count(*) filter (where w.len_en <= 20)                                                    as type_translation
      from w
     group by w.stage_id
  ), sc as (
    select x.stage_id,
           count(*) filter (where char_length(x.en) <= 60
                              and cardinality(string_to_array(regexp_replace(x.en, '[.?!]$', ''), ' ')) between 3 and 8)
             as sentence_order
      from s
      join public.sentences x on x.stage_id = s.stage_id
     where x.published
     group by x.stage_id
  ), cw as materialized (
    -- materialized: 1 chamada de stage_crossword_layout por etapa (sem isso o planner achata a CTE e a função
    -- é reavaliada no join com game_types; medido: 28 ms → 14 ms para 60 etapas)
    select s.stage_id,
           coalesce(jsonb_array_length(public.stage_crossword_layout(s.stage_id) -> 'entries'), 0) as crossword
      from s
  )
  select s.stage_id, g.code, g.sort_order, a.apt, g.min_apt, a.apt >= g.min_apt
    from s
    join cw on cw.stage_id = s.stage_id
    left join wc on wc.stage_id = s.stage_id
    left join sc on sc.stage_id = s.stage_id
   cross join public.game_types g
   cross join lateral (
     select coalesce(case g.code
              when 'memory'           then wc.memory
              when 'word_search'      then wc.word_search
              when 'hangman'          then wc.hangman
              when 'scramble'         then wc.scramble
              when 'match_pairs'      then wc.match_pairs
              when 'quick_quiz'       then wc.quick_quiz
              when 'fill_blank'       then wc.fill_blank
              when 'picture_word'     then wc.picture_word
              when 'crossword'        then cw.crossword
              when 'sentence_order'   then sc.sentence_order
              when 'true_false'       then wc.true_false
              when 'type_translation' then wc.type_translation
            end, 0)::integer as apt
   ) a
   where g.active;
$$;
comment on function public.stage_game_compat(uuid[]) is
  'Interno, set-based: para cada etapa pedida × jogo ativo, apt (nº de itens aptos, conteudo.md §7), min_apt e '
  'compatible = apt >= min_apt. Conta palavras publicadas da etapa (stage_words) e frases publicadas; crossword = nº de '
  'entries de stage_crossword_layout (0 se null). Jogo ativo sem regra conhecida → apt 0.';

-- -------------------------------------------------------------------------------------
-- 5) get_stage_content (mesma assinatura e erros; campos anteriores mantidos)
-- -------------------------------------------------------------------------------------
create or replace function public.get_stage_content(p_stage_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row record;
  v_games jsonb;
  v_compatible text[];
  v_suggested text[];
  v_result jsonb;
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)

  select * into v_row from public.study_path_rows(v_uid) r where r.stage_id = p_stage_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'STAGE_NOT_AVAILABLE';
  end if;

  -- jogos ativos com aptidão desta etapa (stage_game_compat devolve só jogos ativos)
  select coalesce(jsonb_agg(jsonb_build_object(
                    'code', g.code, 'name_pt', g.name_pt, 'min_items', g.min_items, 'max_items', g.max_items,
                    'uses_sentences', g.uses_sentences, 'apt', c.apt, 'min_apt', c.min_apt, 'compatible', c.compatible)
                  order by g.sort_order), '[]'::jsonb),
         coalesce(array_agg(g.code order by g.sort_order) filter (where c.compatible), '{}'::text[])
    into v_games, v_compatible
    from public.stage_game_compat(array[p_stage_id]) c
    join public.game_types g on g.code = c.game_type;

  -- "sorteio fixo" (design estudar.md): jogos já concluídos (ordem do array) + compatíveis restantes por hash
  -- determinístico do aluno × etapa × jogo; nenhuma escrita.
  v_suggested := array(
    select t.code
      from (
        select d.code, 0 as grp, d.ord, null::text as h
          from unnest(v_row.game_types_completed) with ordinality as d(code, ord)
        union all
        select x.code, 1, null::bigint, md5(v_uid::text || ':' || p_stage_id::text || ':' || x.code)
          from unnest(v_compatible) as x(code)
         where x.code <> all (v_row.game_types_completed)
      ) t
     order by t.grp, t.ord, t.h, t.code
     limit 3);

  select jsonb_build_object(
    'stage', jsonb_build_object('id', v_row.stage_id, 'key', v_row.stage_key, 'position', v_row.stage_position, 'title', v_row.stage_title),
    'level', jsonb_build_object('id', v_row.level_id, 'code', v_row.level_code, 'position', v_row.level_position,
                                'cefr', v_row.level_cefr, 'title', v_row.level_title),
    'unlocked', v_row.unlocked,
    'progress', jsonb_build_object(
      'game_types_completed', to_jsonb(v_row.game_types_completed),
      'games_completed', v_row.games_completed,
      'games_required', 3,
      'completed', v_row.completed),
    'words', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', w.id, 'key', w.key, 'en', w.en, 'pt', w.pt, 'part_of_speech', w.part_of_speech,
               'emoji', w.emoji, 'example_en', w.example_en, 'example_pt', w.example_pt,
               'distractors_en', to_jsonb(w.distractors_en), 'distractors_pt', to_jsonb(w.distractors_pt),
               'crossword_clue', w.crossword_clue, 'position', sw.position) order by sw.position)
        from public.stage_words sw
        join public.words w on w.id = sw.word_id
       where sw.stage_id = p_stage_id and w.published), '[]'::jsonb),
    'sentences', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'key', s.key, 'position', s.position, 'en', s.en, 'pt', s.pt,
               'target_word_id', s.target_word_id) order by s.position)
        from public.sentences s
       where s.stage_id = p_stage_id and s.published), '[]'::jsonb),
    'game_types', v_games,
    'compatible_games', to_jsonb(v_compatible),
    'suggested_games', to_jsonb(v_suggested),
    'crossword', public.stage_crossword_layout(p_stage_id)
  ) into v_result;
  return v_result;
end;
$$;
comment on function public.get_stage_content(uuid) is
  'Etapa publicada completa (palavras, frases, jogos ativos com apt/min_apt/compatible, compatible_games, suggested_games '
  '(até 3: concluídos + compatíveis por hash fixo), crossword (layout ou null), desbloqueio e progresso). '
  'Erros: AUTH_REQUIRED, ACCOUNT_BANNED, STAGE_NOT_AVAILABLE.';

-- -------------------------------------------------------------------------------------
-- 6) get_study_path (mesma assinatura e erros; + stages[].compatible_games)
-- -------------------------------------------------------------------------------------
create or replace function public.get_study_path()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public.assert_active_user();   -- AUTH_REQUIRED (inclui conta excluída) / ACCOUNT_BANNED (D-A5)
  return coalesce((
    with r as (
      select * from public.study_path_rows(v_uid)
    ), cg as (
      -- uma chamada para todas as etapas da trilha (set-based)
      select c.stage_id, array_agg(c.game_type order by c.sort_order) filter (where c.compatible) as games
        from public.stage_game_compat(array(select r.stage_id from r)) c
       group by c.stage_id
    )
    select jsonb_agg(lvl.obj order by lvl.level_position)
    from (
      select r.level_position,
             jsonb_build_object(
               'id', r.level_id, 'code', r.level_code, 'position', r.level_position, 'cefr', r.level_cefr,
               'title', r.level_title, 'description', r.level_description,
               'stages', jsonb_agg(jsonb_build_object(
                  'id', r.stage_id, 'key', r.stage_key, 'position', r.stage_position, 'title', r.stage_title,
                  'unlocked', r.unlocked, 'completed', r.completed, 'games_completed', r.games_completed,
                  'game_types_completed', to_jsonb(r.game_types_completed),
                  'compatible_games', to_jsonb(coalesce(cg.games, '{}'::text[]))) order by r.stage_position)
             ) as obj
      from r
      left join cg on cg.stage_id = r.stage_id
      group by r.level_id, r.level_code, r.level_position, r.level_cefr, r.level_title, r.level_description
    ) lvl
  ), '[]'::jsonb);
end;
$$;
comment on function public.get_study_path() is
  'Níveis → etapas publicadas com unlocked/completed/games_completed/compatible_games do aluno. Erros: AUTH_REQUIRED, ACCOUNT_BANNED.';

-- -------------------------------------------------------------------------------------
-- 7) Privilégios explícitos (o default ACL já nasce fechado; aqui fica declarado)
-- -------------------------------------------------------------------------------------
revoke all on table public.stage_crossword_entries from anon, authenticated;
grant select, insert, update, delete on table public.stage_crossword_entries to authenticated;

revoke all on function public.stage_crossword_layout(uuid) from public, anon, authenticated, service_role;
revoke all on function public.stage_game_compat(uuid[]) from public, anon, authenticated, service_role;

revoke all on function public.get_stage_content(uuid) from public, anon, service_role;
revoke all on function public.get_study_path() from public, anon, service_role;
grant execute on function public.get_stage_content(uuid) to authenticated;
grant execute on function public.get_study_path() to authenticated;

reset lock_timeout;
