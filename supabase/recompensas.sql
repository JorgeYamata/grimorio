-- Grimorio · Etapa 11.3: el DM da XP, monedas y objetos.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido schema.sql (11.1) y mesas.sql (11.2).

-- Cada fila es algo que el DM le dio a un personaje de su mesa.
-- La app del jugador la "recibe" una sola vez (claimed_at) y la suma a su hoja.
-- El historial queda aquí: es la prueba de cuánta XP dio el DM, aunque alguien cambie su hoja.
create table if not exists public.table_awards (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.game_tables (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  character_id text not null,
  kind text not null check (kind in ('xp', 'coins', 'item')),
  xp integer check (xp between -1000000 and 1000000),
  payload jsonb, -- monedas {cp, sp, ep, gp, pp} u objeto {name, quantity, weight, value, description, category}
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  check ((kind = 'xp' and xp is not null) or (kind <> 'xp' and payload is not null))
);

create index if not exists table_awards_user_pending on public.table_awards (user_id) where claimed_at is null;
create index if not exists table_awards_table on public.table_awards (table_id, created_at);

alter table public.table_awards enable row level security;

-- Las ve el jugador que las recibe y el DM de la mesa.
create policy "Ven la recompensa el jugador y su DM" on public.table_awards
  for select to authenticated using (user_id = auth.uid() or public.is_table_dm(table_id));

-- Solo el DM da recompensas, y solo al personaje que ese jugador tiene enlazado en su mesa.
create policy "Solo el DM da recompensas" on public.table_awards
  for insert to authenticated
  with check (
    public.is_table_dm(table_id)
    and claimed_at is null
    and exists (
      select 1 from public.table_members m
      where m.table_id = table_awards.table_id
        and m.user_id = table_awards.user_id
        and m.character_id = table_awards.character_id
    )
  );

-- El jugador solo puede marcar como recibida una recompensa suya (ver la función de abajo).
-- El DM puede deshacer una recompensa mientras el jugador no la haya recibido.
create policy "El DM deshace lo que no se ha recibido" on public.table_awards
  for delete to authenticated using (public.is_table_dm(table_id) and claimed_at is null);

-- Recibir una recompensa: se marca de forma atómica para que dos dispositivos no la sumen dos veces.
-- Devuelve la fila si este dispositivo la "ganó", o nada si ya estaba recibida.
create or replace function public.claim_award(p_award uuid)
returns setof public.table_awards
language sql security definer set search_path = public as $$
  update table_awards set claimed_at = now()
  where id = p_award and user_id = auth.uid() and claimed_at is null
  returning *;
$$;

grant select, insert, delete on public.table_awards to authenticated;
revoke all on function public.claim_award(uuid) from public, anon;
grant execute on function public.claim_award(uuid) to authenticated;
