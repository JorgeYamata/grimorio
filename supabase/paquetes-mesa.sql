-- Grimorio · Paquetes compartidos en la mesa: el DM comparte un paquete de contenido (hechizos y subclases)
-- y todos los jugadores de su mesa lo ven mientras pertenezcan a ella.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mesas.sql. Se puede correr más de una vez sin problema.

create table if not exists public.table_packs (
  table_id uuid not null references public.game_tables (id) on delete cascade,
  slug text not null check (char_length(slug) between 1 and 80),
  name text not null check (char_length(name) between 1 and 80),
  spells jsonb not null default '[]'::jsonb check (jsonb_typeof(spells) = 'array'),
  subclasses jsonb not null default '[]'::jsonb check (jsonb_typeof(subclasses) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (table_id, slug),
  -- Un paquete grande de hechizos pesa unos cientos de KB; esto evita subir algo enorme por error.
  check (octet_length(spells::text) + octet_length(subclasses::text) < 4000000)
);

alter table public.table_packs enable row level security;

drop policy if exists "Ven los paquetes el DM y los jugadores" on public.table_packs;
drop policy if exists "Solo el DM comparte paquetes" on public.table_packs;

create policy "Ven los paquetes el DM y los jugadores" on public.table_packs
  for select to authenticated using (public.is_table_dm(table_id) or public.is_table_member(table_id));
create policy "Solo el DM comparte paquetes" on public.table_packs
  for all to authenticated using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

grant select, insert, update, delete on public.table_packs to authenticated;
