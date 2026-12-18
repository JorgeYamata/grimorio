-- Grimorio · Iniciativa (mejora 2): enemigos del bestiario con su ficha y sus PG.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido iniciativa.sql e iniciativa-2.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esas reglas, no borra datos.)

-- De qué monstruo del bestiario es cada enemigo (para abrir su ficha). Lo ven todos: solo dice qué criatura es.
alter table public.table_initiative add column if not exists monster_id text
  check (monster_id is null or char_length(monster_id) <= 80);

-- PG de los enemigos, en una tabla aparte que SOLO ve el DM (los jugadores no deben saber cuánto les falta).
create table if not exists public.table_initiative_hp (
  entry_id uuid primary key references public.table_initiative (id) on delete cascade,
  table_id uuid not null references public.game_tables (id) on delete cascade,
  hp_current integer not null check (hp_current between 0 and 9999),
  hp_max integer not null check (hp_max between 1 and 9999)
);

alter table public.table_initiative_hp enable row level security;

drop policy if exists "Solo el DM ve los PG de los enemigos" on public.table_initiative_hp;
create policy "Solo el DM ve los PG de los enemigos" on public.table_initiative_hp
  for all to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

grant select, insert, update, delete on public.table_initiative_hp to authenticated;

-- El DM mete un monstruo a la iniciativa: el d20 lo tira el servidor (oculto) y se guardan sus PG.
create or replace function public.roll_initiative_monster(
  p_table uuid, p_name text, p_bonus integer, p_monster text, p_hp integer
)
returns public.table_initiative
language plpgsql security definer set search_path = public as $$
declare
  v_row table_initiative;
begin
  if not public.is_table_dm(p_table) then raise exception 'Solo el DM puede agregar enemigos.'; end if;
  v_row := public.roll_initiative(p_table, p_name, p_bonus, 'normal');
  update table_initiative set monster_id = left(p_monster, 80) where id = v_row.id returning * into v_row;
  if coalesce(p_hp, 0) > 0 then
    insert into table_initiative_hp (entry_id, table_id, hp_current, hp_max)
    values (v_row.id, p_table, least(p_hp, 9999), least(p_hp, 9999));
  end if;
  return v_row;
end;
$$;

revoke all on function public.roll_initiative_monster(uuid, text, integer, text, integer) from public, anon;
grant execute on function public.roll_initiative_monster(uuid, text, integer, text, integer) to authenticated;
