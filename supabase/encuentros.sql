-- Grimorio · Encuentros preparados: el DM arma sus encuentros antes de jugar y los "corre" en la partida.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mesas.sql e iniciativa-3.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esa regla, no borra datos.)

create table if not exists public.table_encounters (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  -- [{ "monster_id": "srd51:goblin", "count": 4 }, …]
  monsters jsonb not null default '[]'::jsonb check (jsonb_typeof(monsters) = 'array'),
  notes text not null default '' check (char_length(notes) <= 1000),
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists table_encounters_table_idx on public.table_encounters (table_id, created_at);

alter table public.table_encounters enable row level security;

-- Solo el DM los ve y los cambia: los jugadores no deben saber qué viene.
drop policy if exists "Solo el DM ve sus encuentros" on public.table_encounters;
create policy "Solo el DM ve sus encuentros" on public.table_encounters
  for all to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

grant select, insert, update, delete on public.table_encounters to authenticated;
