// Al volver de Google o de un enlace del correo, Supabase regresa a la app con datos en la dirección:
//   …/grimorio/?code=…                       (todo bien: la librería cambia el código por la sesión)
//   …/grimorio/?error=…&error_description=…  (o con # en vez de ?)
// La app usa # para sus pantallas, así que hay que leer y limpiar eso ANTES de que se dibuje nada.

const RETURN_KEY = "grimorio:volver-a";

// Antes de salir a Google o de pedir el correo: a qué pantalla regresar.
export function rememberReturn(hash: string) {
  try {
    localStorage.setItem(RETURN_KEY, hash);
  } catch {
    // sin almacenamiento: regresa al inicio
  }
}

function takeReturn(): string {
  try {
    const hash = localStorage.getItem(RETURN_KEY) ?? "";
    localStorage.removeItem(RETURN_KEY);
    return /^#\/[\w\-/]*$/.test(hash) ? hash : "";
  } catch {
    return "";
  }
}

export interface AuthReturn {
  errorMessage: string; // "" si no hubo error
  cleanUrl: string | null; // la dirección que debe quedar (null = no cambia)
}

// Solo calcula (se puede probar sin navegador).
export function parseAuthReturn(href: string, savedHash: string): AuthReturn {
  const url = new URL(href);
  const fromHash = url.hash.startsWith("#/") ? new URLSearchParams() : new URLSearchParams(url.hash.slice(1));
  const read = (name: string) => url.searchParams.get(name) ?? fromHash.get(name);
  const failed = read("error") ?? read("error_code");
  const hasCode = url.searchParams.has("code");
  if (!failed && !hasCode) return { errorMessage: "", cleanUrl: null };

  const code = read("error_code") ?? "";
  for (const name of ["error", "error_code", "error_description", "sb"]) url.searchParams.delete(name);
  // El "code" lo quita la librería cuando lo usa.
  if (failed || !url.hash.startsWith("#/")) url.hash = savedHash || "#/ajustes";
  return {
    errorMessage: !failed
      ? ""
      : /otp_expired/.test(code)
        ? "Ese enlace ya se usó o ya venció. Pide otro."
        : /access_denied/.test(failed)
          ? "No se completó el inicio de sesión."
          : "No se pudo iniciar sesión con ese enlace. Inténtalo otra vez.",
    cleanUrl: url.toString(),
  };
}

export function handleAuthReturn(): string {
  if (typeof window === "undefined" || !window.location?.href) return "";
  const isReturn = /[?&#](code|error|error_code)=/.test(window.location.href);
  if (!isReturn) return "";
  const result = parseAuthReturn(window.location.href, takeReturn());
  if (result.cleanUrl) window.history.replaceState(window.history.state, "", result.cleanUrl);
  return result.errorMessage;
}
