-- Grimorio · Etapa 11.1: respaldo de personajes en la nube.
-- Cópialo completo en Supabase → SQL Editor → New query, y presiona "Run".

-- Personajes: cada fila es un personaje completo (en JSON) de una cuenta.
create table if not exists public.characters (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  primary key (owner, id)
);

-- Hechizos personalizados de cada cuenta.
create table if not exists public.custom_spells (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  primary key (owner, id)
);

-- Permiso para que la app (usuarios con sesión iniciada) use estas tablas por la API.
-- Las reglas de abajo deciden QUÉ filas puede tocar cada quien.
grant select, insert, update, delete on public.characters to authenticated;
grant select, insert, update, delete on public.custom_spells to authenticated;

-- Seguridad a nivel de fila (RLS): sin estas reglas, nadie puede leer ni escribir nada.
alter table public.characters enable row level security;
alter table public.custom_spells enable row level security;

-- Cada quien solo ve y cambia lo suyo.
create policy "Cada cuenta lee sus personajes" on public.characters
  for select to authenticated using (owner = auth.uid());
create policy "Cada cuenta crea sus personajes" on public.characters
  for insert to authenticated with check (owner = auth.uid());
create policy "Cada cuenta edita sus personajes" on public.characters
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Cada cuenta borra sus personajes" on public.characters
  for delete to authenticated using (owner = auth.uid());

create policy "Cada cuenta lee sus hechizos" on public.custom_spells
  for select to authenticated using (owner = auth.uid());
create policy "Cada cuenta crea sus hechizos" on public.custom_spells
  for insert to authenticated with check (owner = auth.uid());
create policy "Cada cuenta edita sus hechizos" on public.custom_spells
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "Cada cuenta borra sus hechizos" on public.custom_spells
  for delete to authenticated using (owner = auth.uid());
