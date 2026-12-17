-- Grimorio · Jugar a distancia (parte 1): enlace de invitación y enlace de la llamada.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido schema.sql, mesas.sql, recompensas.sql, tiradas.sql y dm-mejoras.sql.
-- Se puede correr más de una vez sin problema.

-- Enlace de la videollamada de la mesa (WhatsApp, Meet, Discord…). Lo pega el DM; todos lo ven.
alter table public.game_tables
  add column if not exists call_link text
  check (call_link is null or (char_length(call_link) <= 300 and call_link ~ '^https://'));

-- El DM puede cambiarlo (las reglas "Solo el DM edita su mesa" ya limitan quién).
grant update (call_link) on public.game_tables to authenticated;

-- Ver a qué mesa invita un código antes de unirse (nombre de la mesa y del DM).
-- Quien tiene el código ya puede unirse, así que mostrar esto no abre nada nuevo.
create or replace function public.peek_game_table(p_code text)
returns table (id uuid, name text, dm_name text, edition text, is_dm boolean, is_member boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.dm_name, t.edition,
         t.dm = auth.uid(),
         exists (select 1 from table_members m where m.table_id = t.id and m.user_id = auth.uid())
  from game_tables t
  where t.invite_code = upper(replace(replace(trim(p_code), '-', ''), ' ', ''))
    and auth.uid() is not null;
$$;

revoke all on function public.peek_game_table(text) from public, anon;
grant execute on function public.peek_game_table(text) to authenticated;
