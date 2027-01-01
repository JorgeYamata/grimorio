import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { handleAuthReturn } from "./authReturn";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;
// En las pruebas (npm test) nunca se conecta a la nube real, aunque exista .env.local.
const isTest = import.meta.env.MODE === "test";

// Si se vuelve de Google o de un enlace del correo: arregla la dirección antes de que la lea la librería.
// "" si no hubo problema.
export const authReturnError = url && key && !isTest ? handleAuthReturn() : "";

// Si no hay datos de Supabase, la app funciona igual, solo que sin nube.
// La "publishable key" (o "anon key") es pública por diseño: la seguridad la ponen las reglas (RLS) del servidor.
export const supabase: SupabaseClient | null =
  url && key && !isTest
    ? createClient(url, key, {
        // "pkce": la sesión nunca viaja en la dirección, solo un código de un uso que sirve en este navegador.
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
      })
    : null;

export const cloudConfigured = supabase !== null;
