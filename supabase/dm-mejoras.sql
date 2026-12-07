-- Grimorio · Etapa 13: el DM da inspiración y sube de nivel por hitos.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido schema.sql, mesas.sql, recompensas.sql y tiradas.sql.
-- Se puede correr más de una vez sin problema.

-- Forma de subir de nivel de la mesa: 'xp' (por experiencia) o 'milestone' (por hitos: el DM decide).
alter table public.game_tables
  add column if not exists level_mode text not null default 'xp'
  check (level_mode in ('xp', 'milestone'));

-- El DM puede cambiarla (las reglas "Solo el DM edita su mesa" ya limitan quién).
grant update (level_mode) on public.game_tables to authenticated;

-- Dos tipos nuevos de recompensa:
--   inspiration = inspiración  (payload {"amount": 1})
--   level       = subir de nivel por hito (payload {"levels": 1})
alter table public.table_awards drop constraint if exists table_awards_kind_check;
alter table public.table_awards
  add constraint table_awards_kind_check check (kind in ('xp', 'coins', 'item', 'inspiration', 'level'));
