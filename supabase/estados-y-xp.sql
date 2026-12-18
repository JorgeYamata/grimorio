-- Grimorio · Estados en combate: el DM pone o quita estados (Derribado, Envenenado…) a jugadores y criaturas,
-- y una salvación fallida puede dejar un estado. La concentración y la XP no necesitan nada nuevo aquí.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido danio.sql, hechizos-combate.sql, iniciativa.sql y salvaciones-jugadores.sql.
-- Se puede correr más de una vez sin problema.
-- (Supabase avisa de "destructive operations" por los "drop constraint": solo cambian reglas, no borran datos.)

-- 1) table_damage también lleva estados: kind = 'condition_add' o 'condition_remove' con el estado en "condition".
alter table public.table_damage add column if not exists condition text
  check (condition is null or char_length(condition) <= 20);
alter table public.table_damage drop constraint if exists table_damage_kind_check;
alter table public.table_damage add constraint table_damage_kind_check
  check (kind in ('damage', 'healing', 'condition_add', 'condition_remove'));
-- Un estado no lleva daño: se guarda con cantidad 0.
alter table public.table_damage drop constraint if exists table_damage_amount_check;
alter table public.table_damage add constraint table_damage_amount_check check (amount between 0 and 999);

-- 2) Estado que queda si el jugador falla la salvación que pidió el DM ("queda envenenado").
alter table public.table_player_saves add column if not exists condition text
  check (condition is null or char_length(condition) <= 20);

-- 3) Estados de las criaturas del DM: los ve toda la mesa, solo el DM los cambia.
alter table public.table_initiative add column if not exists conditions text[] not null default '{}';
grant update (conditions) on public.table_initiative to authenticated;
