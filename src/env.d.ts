// Variables de entorno de Vite. Se leen del archivo .env.local (en tu computadora)
// o de las "Variables" del repositorio en GitHub (en la versión publicada).
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
