-- =====================================================================================
-- BitEnglish · 20261029120200_content.sql
-- Conteúdo pedagógico: levels → stages → stage_words ← words; sentences; game_types e
-- achievements (referência, populadas aqui). Nomes de colunas = campos do pacote
-- content/schema.json (chaves naturais code/key permitem import idempotente por upsert).
--
-- Rollback: drop table sentences, stage_words, words, stages, levels, achievements,
-- game_types cascade; drop function content_audit().
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- levels
-- -------------------------------------------------------------------------------------
create table public.levels (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  position    smallint not null,
  cefr        text not null,
  title       text not null,
  description text,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint levels_code_key unique (code),
  constraint levels_position_key unique (position),
  constraint levels_code_format check (code ~ '^L[1-9][0-9]?$'),
  constraint levels_position_range check (position between 1 and 20),
  constraint levels_cefr_check check (cefr in ('A1', 'A2', 'B1', 'B2')),
  constraint levels_title_len check (char_length(btrim(title)) between 1 and 60),
  constraint levels_description_len check (description is null or char_length(description) <= 300)
);
comment on table public.levels is 'Níveis da trilha (L1..L5, A1→B1). Chave natural: code.';

-- -------------------------------------------------------------------------------------
-- stages
-- -------------------------------------------------------------------------------------
create table public.stages (
  id         uuid primary key default gen_random_uuid(),
  level_id   uuid not null references public.levels (id) on delete cascade,
  key        text not null,
  position   smallint not null,
  title      text not null,
  published  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stages_key_key unique (key),
  constraint stages_level_position_key unique (level_id, position),
  constraint stages_key_format check (key ~ '^l[0-9]{1,2}-s[0-9]{2}$'),
  constraint stages_position_range check (position between 1 and 30),
  constraint stages_title_len check (char_length(btrim(title)) between 1 and 60)
);
comment on table public.stages is 'Etapas de um nível (10 palavras + 5 frases). Chave natural: key (ex.: l1-s01).';

-- -------------------------------------------------------------------------------------
-- words
-- -------------------------------------------------------------------------------------
create table public.words (
  id             uuid primary key default gen_random_uuid(),
  key            text not null,
  en             text not null,
  pt             text not null,
  part_of_speech public.part_of_speech not null,
  emoji          text,
  example_en     text not null,
  example_pt     text not null,
  distractors_en text[] not null,
  distractors_pt text[] not null,
  crossword_clue text not null,
  published      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint words_key_key unique (key),
  constraint words_key_format check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint words_en_len check (char_length(btrim(en)) between 1 and 40),
  constraint words_pt_len check (char_length(btrim(pt)) between 1 and 60),
  constraint words_emoji_format check (emoji is null or emoji ~ '^[0-9a-f]{4,6}(-[0-9a-f]{4,6})*$'),
  constraint words_example_en_len check (char_length(btrim(example_en)) between 1 and 160),
  constraint words_example_pt_len check (char_length(btrim(example_pt)) between 1 and 160),
  constraint words_distractors_en_check check (
    cardinality(distractors_en) = 3 and array_position(distractors_en, null) is null and not (en = any (distractors_en))
  ),
  constraint words_distractors_pt_check check (
    cardinality(distractors_pt) = 3 and array_position(distractors_pt, null) is null and not (pt = any (distractors_pt))
  ),
  -- ≤ 60: a barra da pista das cruzadas tem 2 linhas em 360 px (docs/design/ux/jogos/crossword.md)
  constraint words_crossword_clue_len check (char_length(btrim(crossword_clue)) between 3 and 60)
);
comment on table public.words is 'Palavras (EN→PT) com todos os campos usados pelos 12 jogos. Chave natural: key (slug).';
comment on column public.words.emoji is 'Nome do arquivo Twemoji (CC BY 4.0), ex.: 1f34e. Null = sem imagem.';
comment on column public.words.crossword_clue is
  'Pista em inglês simples (3..60), cuja resposta é a palavra EN; o PT aparece no botão "Ver tradução" (D-A13, design crossword.md).';

-- -------------------------------------------------------------------------------------
-- stage_words (N:N com ordem)
-- -------------------------------------------------------------------------------------
create table public.stage_words (
  stage_id uuid not null references public.stages (id) on delete cascade,
  word_id  uuid not null references public.words (id) on delete cascade,
  position smallint not null,
  constraint stage_words_pkey primary key (stage_id, word_id),
  constraint stage_words_stage_position_key unique (stage_id, position),
  constraint stage_words_position_range check (position between 1 and 30)
);
comment on table public.stage_words is 'Palavras de cada etapa, com a ordem do pacote (position = índice no array + 1).';

create index stage_words_word_id_idx on public.stage_words (word_id);

-- -------------------------------------------------------------------------------------
-- sentences
-- -------------------------------------------------------------------------------------
create table public.sentences (
  id             uuid primary key default gen_random_uuid(),
  key            text not null,
  stage_id       uuid not null references public.stages (id) on delete cascade,
  position       smallint not null,
  en             text not null,
  pt             text not null,
  target_word_id uuid references public.words (id) on delete set null,
  published      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint sentences_key_key unique (key),
  constraint sentences_stage_position_key unique (stage_id, position),
  constraint sentences_position_range check (position between 1 and 10),
  constraint sentences_en_len check (char_length(btrim(en)) between 1 and 160),
  constraint sentences_pt_len check (char_length(btrim(pt)) between 1 and 160)
);
comment on table public.sentences is
  'Frases da etapa, usadas por Ordene a frase. Complete a frase usa words.example_en; Verdadeiro ou falso usa words.en/pt (D-A13).';

create index sentences_target_word_id_idx on public.sentences (target_word_id) where target_word_id is not null;

-- -------------------------------------------------------------------------------------
-- game_types (referência)
-- -------------------------------------------------------------------------------------
create table public.game_types (
  code                 text primary key,
  name_pt              text not null,
  min_items            smallint not null,
  max_items            smallint not null,
  min_seconds          smallint not null,
  min_seconds_per_item numeric(4, 2) not null,
  uses_sentences       boolean not null default false,
  review_allowed       boolean not null default false,
  review_min_items     smallint,
  active               boolean not null default true,
  sort_order           smallint not null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint game_types_code_format check (code ~ '^[a-z][a-z_]{1,29}$'),
  constraint game_types_name_len check (char_length(btrim(name_pt)) between 1 and 40),
  constraint game_types_items_range check (min_items between 1 and 50 and max_items between min_items and 50),
  constraint game_types_review_min_items_check check (
    (review_allowed and review_min_items is not null and review_min_items between 1 and max_items)
    or (not review_allowed and review_min_items is null)
  ),
  constraint game_types_min_seconds_range check (min_seconds between 0 and 600),
  constraint game_types_min_seconds_per_item_range check (min_seconds_per_item between 0 and 60)
);
comment on table public.game_types is
  'Os 12 mini-jogos e os limites antifraude (itens e tempo mínimo = greatest(min_seconds, min_seconds_per_item × items)). '
  'Faixas contêm as partidas da tabela de restrições do design (docs/design/ux/jogos/README.md, D-A13).';
comment on column public.game_types.code is
  'Código snake_case usado nas RPCs (D-A13). Slug do design/asset = code com "-" no lugar de "_", exceto scramble ↔ word-scramble.';
comment on column public.game_types.uses_sentences is
  'true = o material da etapa são as frases publicadas (só sentence_order); false = as palavras publicadas da etapa.';
comment on column public.game_types.review_min_items is
  'Piso de itens no modo review (null se o jogo não aceita revisão). quick_quiz = 1: revisão com 1..4 palavras vencidas (D-A13).';

insert into public.game_types
  (code, name_pt, min_items, max_items, min_seconds, min_seconds_per_item, uses_sentences, review_allowed, review_min_items, sort_order)
values
  ('memory',           'Jogo da memória',     4, 10, 10, 2.00, false, false, null,  1),
  ('word_search',      'Caça-palavras',       4, 10, 15, 2.50, false, false, null,  2),
  ('hangman',          'Forca',               3, 10, 10, 2.00, false, false, null,  3),
  ('scramble',         'Palavra embaralhada', 4, 10, 10, 1.50, false, false, null,  4),
  ('match_pairs',      'Ligar pares',         4, 20,  8, 1.00, false, true,  4,     5),
  ('quick_quiz',       'Quiz relâmpago',      5, 20,  8, 1.00, false, true,  1,     6),
  ('fill_blank',       'Complete a frase',    3, 10, 10, 1.50, false, false, null,  7),
  ('picture_word',     'Imagem → palavra',    4, 10,  8, 1.00, false, false, null,  8),
  ('crossword',        'Palavras cruzadas',   4, 10, 20, 3.00, false, false, null,  9),
  ('sentence_order',   'Ordene a frase',      3,  5, 10, 2.50, true,  false, null, 10),
  ('true_false',       'Verdadeiro ou falso', 5, 15,  8, 0.80, false, false, null, 11),
  ('type_translation', 'Digite a tradução',   4, 10, 10, 2.00, false, false, null, 12);

-- -------------------------------------------------------------------------------------
-- achievements (referência)
-- -------------------------------------------------------------------------------------
create table public.achievements (
  code           text primary key,
  title_pt       text not null,
  description_pt text not null,
  sort_order     smallint not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint achievements_code_format check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
comment on table public.achievements is 'As 10 conquistas do MVP (regras em docs/dados/gamificacao.md).';

insert into public.achievements (code, title_pt, description_pt, sort_order) values
  ('first-lesson',   'Primeira lição',      'Conclua sua primeira etapa.',                                1),
  ('streak-7-days',  'Sequência de 7 dias', 'Jogue 7 dias seguidos.',                                     2),
  ('streak-30-days', 'Sequência de 30 dias','Jogue 30 dias seguidos.',                                    3),
  ('words-100',      '100 palavras',        'Aprenda 100 palavras (caixa 3 ou mais na revisão).',         4),
  ('words-500',      '500 palavras',        'Aprenda 500 palavras (caixa 3 ou mais na revisão).',         5),
  ('perfect-round',  'Rodada perfeita',     'Termine um jogo sem nenhum erro.',                           6),
  ('class-champion', 'Turma campeã',        'Sua turma terminou a semana em 1º lugar no ranking.',        7),
  ('early-bird',     'Madrugador',          'Conclua um jogo entre 5h e 8h (horário de Brasília).',       8),
  ('night-owl-mode', 'Coruja',              'Conclua um jogo entre 22h e 2h (horário de Brasília).',      9),
  ('fast-talker',    'Bom de papo',         'Envie 50 mensagens no chat.',                               10);

-- -------------------------------------------------------------------------------------
-- updated_at
-- -------------------------------------------------------------------------------------
create trigger levels_set_updated_at before update on public.levels for each row execute function public.set_updated_at();
create trigger stages_set_updated_at before update on public.stages for each row execute function public.set_updated_at();
create trigger words_set_updated_at before update on public.words for each row execute function public.set_updated_at();
create trigger sentences_set_updated_at before update on public.sentences for each row execute function public.set_updated_at();
create trigger game_types_set_updated_at before update on public.game_types for each row execute function public.set_updated_at();
create trigger achievements_set_updated_at before update on public.achievements for each row execute function public.set_updated_at();

-- -------------------------------------------------------------------------------------
-- Auditoria de conteúdo: só quando há usuário autenticado (admin pelo app/RPC).
-- Seed e importador rodando como postgres (auth.uid() nulo) não auditam.
-- audit_log é criada em 20261029120500_admin_ops.sql (plpgsql resolve em tempo de execução).
-- -------------------------------------------------------------------------------------
create or replace function public.content_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_target text;
  v_details jsonb;
begin
  if auth.uid() is null then
    return null;
  end if;

  v_target := coalesce(
    v_row ->> 'id',
    v_row ->> 'code',
    case when v_row ? 'stage_id' and v_row ? 'word_id' then (v_row ->> 'stage_id') || ':' || (v_row ->> 'word_id') end
  );

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_array(v_old -> n.key, n.value)), '{}'::jsonb)
      into v_details
      from jsonb_each(v_new) n
     where n.key <> 'updated_at' and (v_old -> n.key) is distinct from n.value;
    if v_details = '{}'::jsonb then
      return null;
    end if;
    v_details := jsonb_build_object('changes', v_details);
  elsif tg_op = 'INSERT' then
    v_details := jsonb_build_object('row', v_new);
  else
    v_details := jsonb_build_object('row', v_old);
  end if;

  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), tg_table_name || '.' || lower(tg_op), tg_table_name, v_target, v_details);
  return null;
end;
$$;
comment on function public.content_audit() is
  'Trigger AFTER I/U/D em conteúdo e profanity_terms: grava audit_log (ação <tabela>.<op>) quando auth.uid() não é nulo.';

create trigger levels_audit after insert or update or delete on public.levels for each row execute function public.content_audit();
create trigger stages_audit after insert or update or delete on public.stages for each row execute function public.content_audit();
create trigger words_audit after insert or update or delete on public.words for each row execute function public.content_audit();
create trigger stage_words_audit after insert or update or delete on public.stage_words for each row execute function public.content_audit();
create trigger sentences_audit after insert or update or delete on public.sentences for each row execute function public.content_audit();
create trigger game_types_audit after insert or update or delete on public.game_types for each row execute function public.content_audit();
create trigger achievements_audit after insert or update or delete on public.achievements for each row execute function public.content_audit();

-- -------------------------------------------------------------------------------------
-- RLS: autenticado lê o publicado; admin lê tudo e escreve (auditado pelo trigger acima).
-- -------------------------------------------------------------------------------------
alter table public.levels enable row level security;
alter table public.stages enable row level security;
alter table public.words enable row level security;
alter table public.stage_words enable row level security;
alter table public.sentences enable row level security;
alter table public.game_types enable row level security;
alter table public.achievements enable row level security;

-- levels
create policy levels_select_published_or_admin on public.levels
  for select to authenticated
  using (published or (select public.is_admin()));
create policy levels_admin_insert on public.levels
  for insert to authenticated with check ((select public.is_admin()));
create policy levels_admin_update on public.levels
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy levels_admin_delete on public.levels
  for delete to authenticated using ((select public.is_admin()));

-- stages (exige nível publicado)
create policy stages_select_published_or_admin on public.stages
  for select to authenticated
  using (
    (published and exists (select 1 from public.levels l where l.id = stages.level_id and l.published))
    or (select public.is_admin())
  );
create policy stages_admin_insert on public.stages
  for insert to authenticated with check ((select public.is_admin()));
create policy stages_admin_update on public.stages
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy stages_admin_delete on public.stages
  for delete to authenticated using ((select public.is_admin()));

-- words
create policy words_select_published_or_admin on public.words
  for select to authenticated
  using (published or (select public.is_admin()));
create policy words_admin_insert on public.words
  for insert to authenticated with check ((select public.is_admin()));
create policy words_admin_update on public.words
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy words_admin_delete on public.words
  for delete to authenticated using ((select public.is_admin()));

-- stage_words (exige etapa visível e palavra publicada)
create policy stage_words_select_visible_or_admin on public.stage_words
  for select to authenticated
  using (
    (
      exists (
        select 1 from public.stages s join public.levels l on l.id = s.level_id
        where s.id = stage_words.stage_id and s.published and l.published
      )
      and exists (select 1 from public.words w where w.id = stage_words.word_id and w.published)
    )
    or (select public.is_admin())
  );
create policy stage_words_admin_insert on public.stage_words
  for insert to authenticated with check ((select public.is_admin()));
create policy stage_words_admin_update on public.stage_words
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy stage_words_admin_delete on public.stage_words
  for delete to authenticated using ((select public.is_admin()));

-- sentences (exige etapa visível)
create policy sentences_select_published_or_admin on public.sentences
  for select to authenticated
  using (
    (
      published
      and exists (
        select 1 from public.stages s join public.levels l on l.id = s.level_id
        where s.id = sentences.stage_id and s.published and l.published
      )
    )
    or (select public.is_admin())
  );
create policy sentences_admin_insert on public.sentences
  for insert to authenticated with check ((select public.is_admin()));
create policy sentences_admin_update on public.sentences
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy sentences_admin_delete on public.sentences
  for delete to authenticated using ((select public.is_admin()));

-- game_types (referência: todo autenticado lê; admin escreve)
create policy game_types_select_authenticated on public.game_types
  for select to authenticated using (true);
create policy game_types_admin_insert on public.game_types
  for insert to authenticated with check ((select public.is_admin()));
create policy game_types_admin_update on public.game_types
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy game_types_admin_delete on public.game_types
  for delete to authenticated using ((select public.is_admin()));

-- achievements (referência)
create policy achievements_select_authenticated on public.achievements
  for select to authenticated using (true);
create policy achievements_admin_insert on public.achievements
  for insert to authenticated with check ((select public.is_admin()));
create policy achievements_admin_update on public.achievements
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy achievements_admin_delete on public.achievements
  for delete to authenticated using ((select public.is_admin()));
