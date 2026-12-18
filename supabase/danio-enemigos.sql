-- Grimorio · Los jugadores dañan a las criaturas del DM (sin ver sus PG).
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido iniciativa-3.sql. Se puede correr más de una vez sin problema.
--
-- El jugador nunca lee los PG de una criatura: llama a player_damage_enemy, que los baja en el servidor
-- y deja un registro que solo ve el DM ("Valerius le hizo 8 a Goblin 1 · PG 7 → 0").

create table if not exists public.table_enemy_hits (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  entry_id uuid not null, -- la criatura en la iniciativa (puede borrarse después; el registro queda)
  entry_name text not null,
  attacker_user uuid not null references auth.users (id) on delete cascade,
  attacker_name text not null,
  amount integer not null check (amount between 1 and 999),
  label text not null default '',
  hp_before integer, -- null si el DM no le puso PG a esa criatura
  hp_after integer,
  created_at timestamptz not null default now()
);

create index if not exists table_enemy_hits_table on public.table_enemy_hits (table_id, created_at desc);

alter table public.table_enemy_hits enable row level security;

-- Solo el DM ve los golpes (traen los PG). Nadie los escribe directo: solo la función de abajo.
drop policy if exists "Solo el DM ve los golpes a sus criaturas" on public.table_enemy_hits;
create policy "Solo el DM ve los golpes a sus criaturas" on public.table_enemy_hits
  for select to authenticated
  using (public.is_table_dm(table_id));

grant select on public.table_enemy_hits to authenticated;

create or replace function public.player_damage_enemy(
  p_entry uuid, p_amount integer, p_label text, p_attacker text
)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_entry table_initiative;
  v_before integer;
  v_after integer;
  v_amount integer := greatest(1, least(999, coalesce(p_amount, 0)));
  v_name text;
begin
  select * into v_entry from table_initiative where id = p_entry;
  if not found then raise exception 'Esa criatura ya no está en el combate.'; end if;
  if v_entry.user_id is not null then raise exception 'Solo puedes dañar a las criaturas del DM.'; end if;
  if not (public.is_table_member(v_entry.table_id) or public.is_table_dm(v_entry.table_id)) then
    raise exception 'No estás en esta mesa.';
  end if;

  v_name := left(trim(coalesce(nullif(trim(p_attacker), ''), (
    select display_name from table_members where table_id = v_entry.table_id and user_id = auth.uid()
  ), 'Un jugador')), 60);

  select hp_current into v_before from table_initiative_hp where entry_id = p_entry for update;
  if v_before is not null then
    v_after := greatest(0, v_before - v_amount);
    update table_initiative_hp set hp_current = v_after where entry_id = p_entry;
  end if;

  insert into table_enemy_hits (table_id, entry_id, entry_name, attacker_user, attacker_name, amount, label, hp_before, hp_after)
  values (v_entry.table_id, p_entry, v_entry.name, auth.uid(), v_name, v_amount, left(coalesce(p_label, ''), 80), v_before, v_after);
end;
$$;

revoke all on function public.player_damage_enemy(uuid, integer, text, text) from public, anon;
grant execute on function public.player_damage_enemy(uuid, integer, text, text) to authenticated;

-- Tiempo real: el DM ve los golpes al instante (las reglas hacen que solo le lleguen a él).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_enemy_hits'
  ) then
    alter publication supabase_realtime add table public.table_enemy_hits;
  end if;
end;
$$;
