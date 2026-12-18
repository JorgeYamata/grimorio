-- Grimorio · Daño automático: el DM manda daño a un jugador y su app lo resta sola de la hoja.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mesas.sql y sala-en-vivo.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esas reglas, no borra datos.)
--
-- La hoja vive en el teléfono del jugador, así que el DM no la cambia directamente: deja aquí un "daño pendiente"
-- y la app del jugador lo aplica (y lo marca como aplicado) en cuanto lo recibe o al abrir la app.

create table if not exists public.table_damage (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  target_user uuid not null references auth.users (id) on delete cascade,
  character_id text, -- el personaje que el jugador enlazó en la mesa
  source text not null check (char_length(source) between 1 and 60), -- "Dragón rojo adulto"
  label text not null default '' check (char_length(label) <= 80), -- "Mordisco"
  amount integer not null check (amount between 1 and 999),
  damage_type text check (damage_type is null or char_length(damage_type) <= 30),
  created_at timestamptz not null default now(),
  applied_at timestamptz -- null = todavía no lo aplica la app del jugador
);

create index if not exists table_damage_pending on public.table_damage (target_user) where applied_at is null;

alter table public.table_damage enable row level security;

-- El DM manda daño solo a jugadores de su mesa.
drop policy if exists "El DM manda daño a su mesa" on public.table_damage;
create policy "El DM manda daño a su mesa" on public.table_damage
  for insert to authenticated
  with check (
    public.is_table_dm(table_id)
    and exists (
      select 1 from public.table_members m
      where m.table_id = table_damage.table_id and m.user_id = table_damage.target_user
    )
  );

-- Lo ven el DM de la mesa y el jugador que lo recibe.
drop policy if exists "Ven el daño el DM y quien lo recibe" on public.table_damage;
create policy "Ven el daño el DM y quien lo recibe" on public.table_damage
  for select to authenticated
  using (public.is_table_dm(table_id) or target_user = auth.uid());

-- El jugador solo puede marcar como aplicado su propio daño.
drop policy if exists "El jugador marca su daño como aplicado" on public.table_damage;
create policy "El jugador marca su daño como aplicado" on public.table_damage
  for update to authenticated
  using (target_user = auth.uid()) with check (target_user = auth.uid());

grant select, insert on public.table_damage to authenticated;
grant update (applied_at) on public.table_damage to authenticated;

-- Tiempo real: la app del jugador se entera al instante.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_damage'
  ) then
    alter publication supabase_realtime add table public.table_damage;
  end if;
end;
$$;
