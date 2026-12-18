-- Grimorio · El DM pide salvaciones a los jugadores (aliento de dragón, trampas…).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido mesas.sql y sala-en-vivo.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esas reglas, no borra datos.)
--
-- El DM crea una petición por jugador; la app del jugador le pide tirar, calcula si la superó,
-- se resta el daño (completo, mitad o nada) y guarda aquí el resultado para que el DM lo vea.

create table if not exists public.table_player_saves (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  target_user uuid not null references auth.users (id) on delete cascade,
  character_id text,
  source text not null check (char_length(source) between 1 and 60), -- "Dragón rojo adulto"
  label text not null default '' check (char_length(label) <= 80), -- "Aliento de fuego"
  ability text not null check (ability in ('str', 'dex', 'con', 'int', 'wis', 'cha')),
  dc integer not null check (dc between 1 and 40),
  amount integer check (amount is null or amount between 1 and 999),
  damage_type text check (damage_type is null or char_length(damage_type) <= 30),
  half_on_save boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'rolled', 'cancelled')),
  total integer,
  passed boolean,
  damage_taken integer,
  created_at timestamptz not null default now(),
  rolled_at timestamptz
);

create index if not exists table_player_saves_pending on public.table_player_saves (target_user) where status = 'pending';

alter table public.table_player_saves enable row level security;

-- El DM pide salvaciones solo a jugadores de su mesa.
drop policy if exists "El DM pide salvaciones a su mesa" on public.table_player_saves;
create policy "El DM pide salvaciones a su mesa" on public.table_player_saves
  for insert to authenticated
  with check (
    public.is_table_dm(table_id)
    and status = 'pending'
    and exists (
      select 1 from public.table_members m
      where m.table_id = table_player_saves.table_id and m.user_id = table_player_saves.target_user
    )
  );

drop policy if exists "Ven la salvación el DM y el jugador" on public.table_player_saves;
create policy "Ven la salvación el DM y el jugador" on public.table_player_saves
  for select to authenticated
  using (public.is_table_dm(table_id) or target_user = auth.uid());

-- El jugador anota su tirada; el DM puede cancelarla.
drop policy if exists "El jugador anota su salvación" on public.table_player_saves;
create policy "El jugador anota su salvación" on public.table_player_saves
  for update to authenticated
  using (target_user = auth.uid() or public.is_table_dm(table_id))
  with check (target_user = auth.uid() or public.is_table_dm(table_id));

grant select, insert on public.table_player_saves to authenticated;
grant update (status, total, passed, damage_taken, rolled_at) on public.table_player_saves to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_player_saves'
  ) then
    alter publication supabase_realtime add table public.table_player_saves;
  end if;
end;
$$;
