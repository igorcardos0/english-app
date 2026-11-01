// Gerador do supabase/seed/content.sql (docs/dados/conteudo.md §6): determinístico (mesmo pacote → mesmo arquivo, byte a byte)
// e idempotente (rodar 2× deixa o banco igual; a 2ª execução tem contagens zeradas).

import { CROSSWORD_GENERATOR_VERSION } from "./crossword.ts";
import type { CrosswordLayout } from "./crossword.ts";
import type { LevelFile } from "./types.ts";

export const PKG_TAG = "$bitenglish_pkg$";

export interface SqlPackage {
  packageSha256: string;
  schemaVersion: string;
  mode: "final" | "draft";
  levels: readonly LevelFile[];
  layouts: ReadonlyMap<string, CrosswordLayout | null>;
}

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(obj)
        .sort()
        .map((k) => [k, sortKeysDeep(obj[k])]),
    );
  }
  return value;
}

/** Documento embutido no SQL: níveis (ordem de position) + entries das cruzadas (ordem stage_key, number, direction). */
export function importDocument(pkg: SqlPackage): string {
  const levels = [...pkg.levels].sort((a, b) => a.level.position - b.level.position);
  const crossword: Array<Record<string, unknown>> = [];
  for (const lv of levels) {
    for (const s of [...lv.stages].sort((a, b) => a.position - b.position)) {
      const layout = pkg.layouts.get(s.key);
      if (!layout) throw new Error(`etapa ${s.key} sem layout de cruzadas (V19)`);
      for (const e of layout.entries) {
        crossword.push({
          stage_key: s.key,
          word_key: e.word_key,
          number: e.number,
          direction: e.direction,
          start_row: e.start_row,
          start_col: e.start_col,
        });
      }
    }
  }
  const text = JSON.stringify(sortKeysDeep({ levels, crossword }), null, 1);
  if (text.includes(PKG_TAG)) throw new Error(`o marcador ${PKG_TAG} aparece no conteúdo (V17)`);
  return text;
}

export function generateImportSql(pkg: SqlPackage, opts: { dryRun: boolean }): string {
  const doc = importDocument(pkg);
  const header = [
    "-- =====================================================================================",
    "-- supabase/seed/content.sql — GERADO por content/import.ts. NÃO EDITAR À MÃO.",
    `-- package_sha256=${pkg.packageSha256} schema_version=${pkg.schemaVersion} mode=${pkg.mode}`,
    `-- crossword_generator=${CROSSWORD_GENERATOR_VERSION}${opts.dryRun ? " dry_run=true (termina em rollback)" : ""}`,
    "-- Contrato: docs/dados/conteudo.md §6. Uma transação; upsert por chave natural com IS DISTINCT FROM;",
    "-- stage_words e stage_crossword_entries recalculados por etapa do pacote; quem saiu do pacote é despublicado",
    "-- (nada é apagado de levels/stages/words/sentences). Idempotente: a 2ª execução não muda nada.",
    '-- Produção (só com autorização): psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f <versão --dry-run> antes do real.',
    "-- =====================================================================================",
  ];
  const body = `begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';
select pg_advisory_xact_lock(hashtext('bitenglish.content_import'));

create temp table _pkg on commit drop as
select ${PKG_TAG}${doc}${PKG_TAG}::jsonb as doc;

create temp table _cnt (tabela text primary key, inseridos integer not null default 0, removidos integer not null default 0)
  on commit drop;

create temp table _lv on commit drop as
select f->'level'->>'code' as code, (f->'level'->>'position')::smallint as position, f->'level'->>'cefr' as cefr,
       f->'level'->>'title' as title, f->'level'->>'description' as description
  from _pkg, jsonb_array_elements(_pkg.doc->'levels') as f;

create temp table _st on commit drop as
select f->'level'->>'code' as level_code, s->>'key' as key, (s->>'position')::smallint as position,
       s->>'title' as title, s as raw
  from _pkg, jsonb_array_elements(_pkg.doc->'levels') as f, jsonb_array_elements(f->'stages') as s;

create temp table _wd on commit drop as
select st.key as stage_key, w.ord::smallint as position, w.v->>'key' as key, w.v->>'en' as en, w.v->>'pt' as pt,
       (w.v->>'part_of_speech')::public.part_of_speech as part_of_speech, w.v->>'emoji' as emoji,
       w.v->>'example_en' as example_en, w.v->>'example_pt' as example_pt,
       array(select jsonb_array_elements_text(w.v->'distractors_en')) as distractors_en,
       array(select jsonb_array_elements_text(w.v->'distractors_pt')) as distractors_pt,
       w.v->>'crossword_clue' as crossword_clue
  from _st as st, jsonb_array_elements(st.raw->'words') with ordinality as w(v, ord);

create temp table _se on commit drop as
select st.key as stage_key, x->>'key' as key, (x->>'position')::smallint as position,
       x->>'en' as en, x->>'pt' as pt, x->>'target_word_key' as target_word_key
  from _st as st, jsonb_array_elements(st.raw->'sentences') as x;

create temp table _cw on commit drop as
select c->>'stage_key' as stage_key, c->>'word_key' as word_key, (c->>'number')::smallint as number,
       c->>'direction' as direction, (c->>'start_row')::smallint as start_row, (c->>'start_col')::smallint as start_col
  from _pkg, jsonb_array_elements(_pkg.doc->'crossword') as c;

-- levels
insert into public.levels as t (code, position, cefr, title, description, published)
select code, position, cefr, title, description, true from _lv
on conflict (code) do update
   set position = excluded.position, cefr = excluded.cefr, title = excluded.title,
       description = excluded.description, published = true
 where (t.position, t.cefr, t.title, t.description, t.published)
       is distinct from (excluded.position, excluded.cefr, excluded.title, excluded.description, true);

-- stages
insert into public.stages as t (level_id, key, position, title, published)
select l.id, s.key, s.position, s.title, true from _st s join public.levels l on l.code = s.level_code
on conflict (key) do update
   set level_id = excluded.level_id, position = excluded.position, title = excluded.title, published = true
 where (t.level_id, t.position, t.title, t.published)
       is distinct from (excluded.level_id, excluded.position, excluded.title, true);

-- words (o validador garante key única no pacote, V06)
insert into public.words as t (key, en, pt, part_of_speech, emoji, example_en, example_pt,
                               distractors_en, distractors_pt, crossword_clue, published)
select key, en, pt, part_of_speech, emoji, example_en, example_pt, distractors_en, distractors_pt, crossword_clue, true
  from _wd
on conflict (key) do update
   set en = excluded.en, pt = excluded.pt, part_of_speech = excluded.part_of_speech, emoji = excluded.emoji,
       example_en = excluded.example_en, example_pt = excluded.example_pt, distractors_en = excluded.distractors_en,
       distractors_pt = excluded.distractors_pt, crossword_clue = excluded.crossword_clue, published = true
 where (t.en, t.pt, t.part_of_speech, t.emoji, t.example_en, t.example_pt, t.distractors_en, t.distractors_pt,
        t.crossword_clue, t.published)
       is distinct from (excluded.en, excluded.pt, excluded.part_of_speech, excluded.emoji, excluded.example_en,
        excluded.example_pt, excluded.distractors_en, excluded.distractors_pt, excluded.crossword_clue, true);

-- stage_words: recalculado por etapa do pacote (apaga só os pares que divergem; a cascata leva as entries deles)
create temp table _sw on commit drop as
select s.id as stage_id, w.id as word_id, d.position
  from _wd d join public.stages s on s.key = d.stage_key join public.words w on w.key = d.key;

with d as (
  delete from public.stage_words sw
   where sw.stage_id in (select stage_id from _sw)
     and not exists (select 1 from _sw n
                      where n.stage_id = sw.stage_id and n.word_id = sw.word_id and n.position = sw.position)
  returning 1
)
insert into _cnt (tabela, removidos) select 'stage_words', count(*) from d;

with i as (
  insert into public.stage_words (stage_id, word_id, position)
  select stage_id, word_id, position from _sw
  on conflict (stage_id, word_id) do nothing   -- quem sobrou já está na posição certa
  returning 1
)
update _cnt set inseridos = (select count(*) from i) where tabela = 'stage_words';

-- stage_crossword_entries: recalculado por etapa do pacote (word_key -> word_id)
create temp table _ce on commit drop as
select s.id as stage_id, w.id as word_id, c.number, c.direction, c.start_row, c.start_col
  from _cw c join public.stages s on s.key = c.stage_key join public.words w on w.key = c.word_key;

with d as (
  delete from public.stage_crossword_entries e
   where e.stage_id in (select s.id from public.stages s join _st on _st.key = s.key)
     and not exists (select 1 from _ce n
                      where n.stage_id = e.stage_id and n.word_id = e.word_id and n.number = e.number
                        and n.direction = e.direction and n.start_row = e.start_row and n.start_col = e.start_col)
  returning 1
)
insert into _cnt (tabela, removidos) select 'stage_crossword_entries', count(*) from d;

with i as (
  insert into public.stage_crossword_entries (stage_id, word_id, number, direction, start_row, start_col)
  select stage_id, word_id, number, direction, start_row, start_col from _ce
  on conflict (stage_id, word_id) do nothing   -- quem sobrou é idêntico
  returning 1
)
update _cnt set inseridos = (select count(*) from i) where tabela = 'stage_crossword_entries';

-- sentences (target_word_key -> target_word_id)
insert into public.sentences as t (key, stage_id, position, en, pt, target_word_id, published)
select x.key, s.id, x.position, x.en, x.pt, w.id, true
  from _se x join public.stages s on s.key = x.stage_key left join public.words w on w.key = x.target_word_key
on conflict (key) do update
   set stage_id = excluded.stage_id, position = excluded.position, en = excluded.en, pt = excluded.pt,
       target_word_id = excluded.target_word_id, published = true
 where (t.stage_id, t.position, t.en, t.pt, t.target_word_id, t.published)
       is distinct from (excluded.stage_id, excluded.position, excluded.en, excluded.pt, excluded.target_word_id, true);

-- despublicar o que saiu do pacote (nunca apagar: word_progress, game_sessions e content_reports continuam válidos)
update public.sentences set published = false where published and key  not in (select key  from _se);
update public.words     set published = false where published and key  not in (select key  from _wd);
update public.stages    set published = false where published and key  not in (select key  from _st);
update public.levels    set published = false where published and code not in (select code from _lv);

-- contagens desta execução (now() é constante na transação; set_updated_at grava now())
select tabela, inseridos, atualizados, despublicados, removidos, publicados_total
  from (
    select 1 as ordem, 'levels' as tabela,
           count(*) filter (where created_at = now())::integer as inseridos,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer as atualizados,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer as despublicados,
           0 as removidos, count(*) filter (where published)::integer as publicados_total
      from public.levels
    union all
    select 2, 'stages', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.stages
    union all
    select 3, 'words', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.words
    union all
    select 4, 'stage_words', c.inseridos, 0, 0, c.removidos, (select count(*) from public.stage_words)::integer
      from _cnt c where c.tabela = 'stage_words'
    union all
    select 5, 'stage_crossword_entries', c.inseridos, 0, 0, c.removidos,
           (select count(*) from public.stage_crossword_entries)::integer
      from _cnt c where c.tabela = 'stage_crossword_entries'
    union all
    select 6, 'sentences', count(*) filter (where created_at = now())::integer,
           count(*) filter (where updated_at = now() and created_at < now() and published)::integer,
           count(*) filter (where updated_at = now() and created_at < now() and not published)::integer,
           0, count(*) filter (where published)::integer
      from public.sentences
  ) as n
 order by ordem;

${opts.dryRun ? "rollback;   -- --dry-run: nada foi gravado" : "commit;"}
`;
  return `${header.join("\n")}\n${body}`;
}
