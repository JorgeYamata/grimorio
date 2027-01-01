// Nombre único para cada canal que escucha cambios de la base de datos.
// Supabase reutiliza un canal si el nombre se repite: dos pantallas que escuchan lo mismo (p. ej. la iniciativa
// en la hoja y en el libro de conjuros) compartían canal, y al cerrarse una, la otra dejaba de enterarse.
// Solo para avisos de cambios (postgres_changes); los canales de presencia o mensajes directos usan su nombre fijo.
let counter = 0;

export function changesTopic(base: string): string {
  counter += 1;
  return `${base}:${counter}`;
}
