-- Grimorio · Iniciativa (mejora): el DM puede agregar a un jugador que juega sin teléfono.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido iniciativa.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esa regla, no borra datos.)

-- El DM agrega enemigos (sin user_id) o a un jugador de su mesa.
;
drop policy if exists "El DM agrega enemigos" on public.table_initiative;
drop policy if exists "El DM agrega enemigos y jugadores" on public.table_initiative;
create policy "El DM agrega enemigos y jugadores" on public.table_initiative
  for insert to authenticated
  with check (
    public.is_table_dm(table_id)
    and (
      user_id is null
      or exists (
        select 1 from public.table_members m
        where m.table_id = table_initiative.table_id and m.user_id = table_initiative.user_id
      )
    )
  );

-- El DM tira por un jugador (d20 del servidor, a la vista de todos en el historial).
create or replace function public.roll_initiative_for(p_table uuid, p_user uuid, p_name text, p_bonus integer)
returns public.table_initiative
language plpgsql security definer set search_path = public as $$
declare
  v_bonus int := greatest(-30, least(30, coalesce(p_bonus, 0)));
  v_name text := left(trim(coalesce(p_name, '')), 60);
  v_roll table_rolls;
  v_row table_initiative;
begin
  if not public.is_table_dm(p_table) then raise exception 'Solo el DM puede tirar por un jugador.'; end if;
  if v_name = '' then raise exception 'Falta el nombre para la iniciativa.'; end if;
  if not exists (select 1 from table_members where table_id = p_table and user_id = p_user) then
    raise exception 'Ese jugador no está en la mesa.';
  end if;
  if exists (select 1 from table_initiative where table_id = p_table and user_id = p_user) then
    raise exception 'Ese jugador ya está en el orden de iniciativa.';
  end if;

  v_roll := public.roll_for_table(
    p_table,
    '1d20' || case when v_bonus >= 0 then '+' else '' end || v_bonus::text,
    '[{"count": 1, "sides": 20, "sign": 1}]'::jsonb,
    v_bonus,
    'normal',
    'Iniciativa',
    v_name,
    false
  );

  insert into table_initiative (table_id, user_id, name, initiative, bonus)
  values (p_table, p_user, v_name, v_roll.total, v_bonus)
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.roll_initiative_for(uuid, uuid, text, integer) from public, anon;
grant execute on function public.roll_initiative_for(uuid, uuid, text, integer) to authenticated;