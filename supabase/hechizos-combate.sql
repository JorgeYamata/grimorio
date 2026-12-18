-- Grimorio · Hechizos en combate: curar a compañeros y pedir salvaciones a las criaturas del DM.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido danio.sql y danio-enemigos.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esas reglas, no borra datos.)

-- ---------- Curación entre jugadores ----------
-- table_damage ahora también lleva curaciones (kind = 'healing'); la app del que la recibe la suma sola.
alter table public.table_damage add column if not exists kind text not null default 'damage'
  check (kind in ('damage', 'healing'));

-- Un jugador cura a otro de su mesa (Curar heridas, Palabra de curación…).
create or replace function public.player_heal_ally(
  p_table uuid, p_target uuid, p_amount integer, p_label text, p_caster text
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_character text;
begin
  if not (public.is_table_member(p_table) or public.is_table_dm(p_table)) then
    raise exception 'No estás en esta mesa.';
  end if;
  select character_id into v_character from table_members where table_id = p_table and user_id = p_target;
  if not found then raise exception 'Ese jugador no está en la mesa.'; end if;

  insert into table_damage (table_id, target_user, character_id, source, label, amount, damage_type, kind)
  values (
    p_table, p_target, v_character,
    left(coalesce(nullif(trim(p_caster), ''), 'Un compañero'), 60),
    left(coalesce(p_label, ''), 80),
    greatest(1, least(999, coalesce(p_amount, 0))),
    null,
    'healing'
  );
end;
$$;

revoke all on function public.player_heal_ally(uuid, uuid, integer, text, text) from public, anon;
grant execute on function public.player_heal_ally(uuid, uuid, integer, text, text) to authenticated;

-- ---------- Salvaciones que un jugador le pide al DM ----------
-- "Valerius lanzó Bola de fuego: DES CD 15, 28 de daño (mitad si pasa) → Goblin 1, Goblin 2".
-- El DM las tira con los bonificadores de sus criaturas; al jugador solo le llega quién pasó y quién no (sin PG).
create table if not exists public.table_save_requests (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  caster_user uuid not null references auth.users (id) on delete cascade,
  caster_name text not null check (char_length(caster_name) between 1 and 60),
  spell_name text not null check (char_length(spell_name) between 1 and 80),
  ability text not null check (ability in ('str', 'dex', 'con', 'int', 'wis', 'cha')),
  dc integer not null check (dc between 1 and 40),
  amount integer check (amount is null or amount between 1 and 999),
  damage_type text check (damage_type is null or char_length(damage_type) <= 30),
  half_on_save boolean not null default false,
  targets jsonb not null, -- [{ "entry_id": "…", "name": "Goblin 1" }]
  status text not null default 'pending' check (status in ('pending', 'resolved', 'cancelled')),
  results jsonb, -- [{ "name": "Goblin 1", "total": 8, "passed": false }] (sin PG)
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists table_save_requests_pending on public.table_save_requests (table_id) where status = 'pending';

alter table public.table_save_requests enable row level security;

drop policy if exists "Los jugadores piden salvaciones en su mesa" on public.table_save_requests;
create policy "Los jugadores piden salvaciones en su mesa" on public.table_save_requests
  for insert to authenticated
  with check (
    caster_user = auth.uid()
    and (public.is_table_member(table_id) or public.is_table_dm(table_id))
    and status = 'pending' and results is null
  );

drop policy if exists "Ven la salvación el DM y quien la pidió" on public.table_save_requests;
create policy "Ven la salvación el DM y quien la pidió" on public.table_save_requests
  for select to authenticated
  using (public.is_table_dm(table_id) or caster_user = auth.uid());

drop policy if exists "El DM resuelve las salvaciones" on public.table_save_requests;
create policy "El DM resuelve las salvaciones" on public.table_save_requests
  for update to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

grant select, insert on public.table_save_requests to authenticated;
grant update (status, results, resolved_at) on public.table_save_requests to authenticated;

-- ---------- Tiempo real ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_save_requests'
  ) then
    alter publication supabase_realtime add table public.table_save_requests;
  end if;
end;
$$;
