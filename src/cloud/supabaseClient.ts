import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;
// En las pruebas (npm test) nunca se conecta a la nube real, aunque exista .env.local.
const isTest = import.meta.env.MODE === "test";

// Si no hay datos de Supabase, la app funciona igual, solo que sin nube.
// La "publishable key" (o "anon key") es pública por diseño: la seguridad la ponen las reglas (RLS) del servidor.
export const supabase: SupabaseClient | null =
  url && key && !isTest
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;

export const cloudConfigured = supabase !== null;
