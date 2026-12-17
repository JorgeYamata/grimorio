-- Grimorio · Jugar a distancia (parte 3): sala de la mesa en vivo.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".
-- Antes debes haber corrido distancia.sql. Se puede correr más de una vez sin problema.
--
-- Avisa en tiempo real cuando cambia un personaje, la lista de jugadores o la mesa,
-- para que la sala se actualice sola (sin tocar "Actualizar").
-- Las reglas (RLS) también aplican en tiempo real: cada quien solo recibe lo que ya podía ver.

do $$
declare
  v_table text;
begin
  foreach v_table in array array['characters', 'table_members', 'game_tables'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;
