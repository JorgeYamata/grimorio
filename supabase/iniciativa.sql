-- Grimorio · Jugar a distancia (parte 4): orden de iniciativa.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido tiradas.sql, distancia.sql y sala-en-vivo.sql.
-- Se puede correr más de una vez sin problema.

-- ---------- Tablas ----------

-- Cada fila es alguien en el orden de iniciativa: un jugador (user_id) o un enemigo del DM (user_id vacío).
create table if not exists public.table_initiative (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  initiative integer not null check (initiative between -50 and 100),
  bonus integer not null default 0 check (bonus between -30 and 30), -- desempata
  created_at timestamptz not null default now()
);

-- Un jugador aparece una sola vez por mesa.
create unique index if not exists table_initiative_player
  on public.table_initiative (table_id, user_id) where user_id is not null;

-- De quién es el turno y en qué ronda va el combate (0 = sin combate).
alter table public.game_tables add column if not exists initiative_turn uuid;
alter table public.game_tables add column if not exists initiative_round integer not null default 0;
grant update (initiative_turn, initiative_round) on public.game_tables to authenticated;

alter table public.table_initiative enable row level security;

-- ---------- Reglas (RLS) ----------

drop policy if exists "Ven la iniciativa los de la mesa" on public.table_initiative;
create policy "Ven la iniciativa los de la mesa" on public.table_initiative
  for select to authenticated
  using (public.is_table_member(table_id) or public.is_table_dm(table_id));

-- El DM agrega enemigos a mano (sin user_id), corrige valores y quita a cualquiera.
drop policy if exists "El DM agrega enemigos" on public.table_initiative;
create policy "El DM agrega enemigos" on public.table_initiative
  for insert to authenticated
  with check (public.is_table_dm(table_id) and user_id is null);

drop policy if exists "El DM corrige la iniciativa" on public.table_initiative;
create policy "El DM corrige la iniciativa" on public.table_initiative
  for update to authenticated
  using (public.is_table_dm(table_id)) with check (public.is_table_dm(table_id));

drop policy if exists "Quitar de la iniciativa" on public.table_initiative;
create policy "Quitar de la iniciativa" on public.table_initiative
  for delete to authenticated
  using (public.is_table_dm(table_id) or user_id = auth.uid());

grant select, insert, delete on public.table_initiative to authenticated;
grant update (name, initiative, bonus) on public.table_initiative to authenticated;

-- ---------- Tirar iniciativa ----------
-- El d20 lo tira el servidor (con roll_for_table, así también sale en el historial).
-- Jugador: una sola tirada por combate. DM: agrega un enemigo nuevo y su tirada es oculta.
create or replace function public.roll_initiative(p_table uuid, p_name text, p_bonus integer, p_mode text)
returns public.table_initiative
language plpgsql security definer set search_path = public as $$
declare
  v_is_dm boolean := public.is_table_dm(p_table);
  v_bonus int := greatest(-30, least(30, coalesce(p_bonus, 0)));
  v_name text := left(trim(coalesce(p_name, '')), 60);
  v_roll table_rolls;
  v_row table_initiative;
begin
  if v_name = '' then raise exception 'Falta el nombre para la iniciativa.'; end if;
  -- Contra trampas: un jugador tira una sola vez; para repetir, el DM tiene que quitarlo del orden.
  if not v_is_dm and exists (
    select 1 from table_initiative where table_id = p_table and user_id = auth.uid()
  ) then
    raise exception 'Ya tiraste iniciativa en esta mesa. Si hace falta repetirla, pídele a tu DM que te quite del orden.';
  end if;

  v_roll := public.roll_for_table(
    p_table,
    '1d20' || case when v_bonus >= 0 then '+' else '' end || v_bonus::text,
    '[{"count": 1, "sides": 20, "sign": 1}]'::jsonb,
    v_bonus,
    coalesce(p_mode, 'normal'),
    'Iniciativa',
    v_name,
    v_is_dm
  );

  if v_is_dm then
    insert into table_initiative (table_id, user_id, name, initiative, bonus)
    values (p_table, null, v_name, v_roll.total, v_bonus)
    returning * into v_row;
  else
    insert into table_initiative (table_id, user_id, name, initiative, bonus)
    values (p_table, auth.uid(), v_name, v_roll.total, v_bonus)
    returning * into v_row;
  end if;
  return v_row;
end;
$$;

revoke all on function public.roll_initiative(uuid, text, integer, text) from public, anon;
grant execute on function public.roll_initiative(uuid, text, integer, text) to authenticated;

-- ---------- Tiempo real ----------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'table_initiative'
  ) then
    alter publication supabase_realtime add table public.table_initiative;
  end if;
end;
$$;
