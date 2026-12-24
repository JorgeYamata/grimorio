-- Grimorio · Limpiar el historial de combate: el DM puede borrar las salvaciones que pidió y los golpes de sus jugadores.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido salvaciones-jugadores.sql y danio-enemigos.sql. Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por el "drop policy": solo reemplaza esas reglas, no borra datos.)

drop policy if exists "El DM borra las salvaciones de su mesa" on public.table_player_saves;
create policy "El DM borra las salvaciones de su mesa" on public.table_player_saves
  for delete to authenticated
  using (public.is_table_dm(table_id));

grant delete on public.table_player_saves to authenticated;

drop policy if exists "El DM borra los golpes a sus criaturas" on public.table_enemy_hits;
create policy "El DM borra los golpes a sus criaturas" on public.table_enemy_hits
  for delete to authenticated
  using (public.is_table_dm(table_id));

grant delete on public.table_enemy_hits to authenticated;
