-- Grimorio · ¿Qué archivos faltan por correr? Solo revisa: no cambia nada.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Corre los que salgan, en el orden en que aparecen. Si no sale ninguna fila, no falta nada.
select orden, archivo as "falta correr"
from (values
  (1, 'schema.sql', to_regclass('public.characters') is not null),
  (2, 'mesas.sql', to_regclass('public.game_tables') is not null),
  (3, 'recompensas.sql', to_regclass('public.table_awards') is not null),
  (4, 'tiradas.sql', to_regclass('public.table_rolls') is not null),
  (5, 'subclases.sql', to_regclass('public.custom_subclasses') is not null),
  (6, 'paquetes-mesa.sql', to_regclass('public.table_packs') is not null),
  (7, 'dm-mejoras.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'game_tables' and column_name = 'level_mode')),
  (8, 'distancia.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'game_tables' and column_name = 'call_link')),
  (9, 'iniciativa.sql', to_regclass('public.table_initiative') is not null),
  (10, 'iniciativa-2.sql', to_regproc('public.roll_initiative_for') is not null),
  (11, 'iniciativa-3.sql', to_regclass('public.table_initiative_hp') is not null),
  (12, 'encuentros.sql', to_regclass('public.table_encounters') is not null),
  (13, 'danio.sql', to_regclass('public.table_damage') is not null),
  (14, 'danio-enemigos.sql', to_regclass('public.table_enemy_hits') is not null),
  (15, 'hechizos-combate.sql', to_regclass('public.table_save_requests') is not null),
  (16, 'salvaciones-jugadores.sql', to_regclass('public.table_player_saves') is not null),
  (17, 'estados-y-xp.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_initiative' and column_name = 'conditions')
    and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_player_saves' and column_name = 'condition') and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_damage' and column_name = 'condition')),
  (18, 'limpiar-historial.sql', exists (
    select 1 from pg_policies where schemaname = 'public' and policyname = 'El DM borra los golpes a sus criaturas')),
  (19, 'sala-en-vivo.sql', (
    select count(*) = 3 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename in ('characters', 'table_members', 'game_tables'))),
  (20, 'dotes.sql', to_regclass('public.custom_feats') is not null),
  (21, 'objetos.sql', to_regclass('public.custom_items') is not null),
  (22, 'combate-2.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'game_tables' and column_name = 'show_hits')),
  (23, 'combate-3.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_initiative' and column_name = 'condition_ends')),
  (24, 'mapas.sql', to_regclass('public.map_tokens') is not null),
  (25, 'mapas-2.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_maps' and column_name = 'fog_enabled')),
  (26, 'mapas-3.sql', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'table_maps' and column_name = 'walls')),
  (27, 'seguridad.sql', to_regproc('public.delete_my_account') is not null)
) as lista (orden, archivo, listo)
where not listo
order by orden;
