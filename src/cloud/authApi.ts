import { clearLocalData } from "./syncEngine";
import { rememberReturn } from "./authReturn";
import { removeTableMapFiles } from "./mapFiles";
import { supabase } from "./supabaseClient";

// Todo lo de la cuenta: crear, entrar, recuperar la contraseña, cambiarla y borrar la cuenta.
// Los correos traen un código para escribirlo aquí; así sirve aunque el correo se abra en otro aparato.

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

// ---------- Errores en español ----------

interface AuthErrorLike {
  message: string;
  code?: string;
  status?: number;
}

export function authErrorMessage({ message, code = "", status }: AuthErrorLike): string {
  const byCode: Record<string, string> = {
    invalid_credentials: "Correo o contraseña incorrectos.",
    user_already_exists: "Ya existe una cuenta con ese correo. Inicia sesión.",
    email_exists: "Ya existe una cuenta con ese correo. Inicia sesión.",
    email_not_confirmed: "Falta confirmar tu correo.",
    email_address_invalid: "Ese correo no es válido.",
    email_address_not_authorized:
      "El envío de correos de Grimorio todavía no está configurado. Avísale a quien administra la app.",
    otp_expired: "El código no es correcto o ya venció. Revísalo o pide otro.",
    weak_password: "Esa contraseña es fácil de adivinar. Usa al menos 8 caracteres con letras y números.",
    same_password: "Esa ya es tu contraseña. Elige una diferente.",
    over_email_send_rate_limit: "Se pidieron demasiados correos. Espera unos minutos y vuelve a intentar.",
    over_request_rate_limit: "Demasiados intentos. Espera unos minutos y vuelve a intentar.",
    signup_disabled: "Por ahora no se pueden crear cuentas nuevas.",
    session_expired: "Tu sesión venció. Vuelve a entrar.",
    session_not_found: "Tu sesión venció. Vuelve a entrar.",
    reauthentication_needed: "Por seguridad, cierra sesión, vuelve a entrar e inténtalo de nuevo.",
  };
  if (byCode[code]) return byCode[code];
  const byText: [RegExp, string][] = [
    [/invalid login credentials/i, byCode.invalid_credentials],
    [/already registered|already exists/i, byCode.user_already_exists],
    [/email not confirmed/i, byCode.email_not_confirmed],
    [/not authorized/i, byCode.email_address_not_authorized],
    [/token has expired or is invalid/i, byCode.otp_expired],
    [/password should/i, byCode.weak_password],
    [/rate limit|too many|security purposes/i, byCode.over_request_rate_limit],
    [/error sending/i, "No se pudo mandar el correo. Inténtalo más tarde."],
    [/invalid.*email|email.*invalid/i, byCode.email_address_invalid],
    [/fetch|network/i, "No hay conexión con el servidor."],
  ];
  const known = byText.find(([pattern]) => pattern.test(message))?.[1];
  if (known) return known;
  if (status === 429) return byCode.over_request_rate_limit;
  // Los mensajes de nuestras funciones ya vienen en español.
  return /[áéíóúñ¿¡]/i.test(message) ? message : "No se pudo completar. Inténtalo otra vez.";
}

export class AuthFailure extends Error {
  readonly code: string;
  constructor(error: AuthErrorLike) {
    super(authErrorMessage(error));
    this.code = error.code ?? (/email not confirmed/i.test(error.message) ? "email_not_confirmed" : "");
  }
}

function check(error: AuthErrorLike | null) {
  if (error) throw new AuthFailure(error);
}

const clean = (email: string) => email.trim().toLowerCase();
// A dónde regresa el enlace del correo o Google (sin la parte del #).
const appUrl = () => `${window.location.origin}${window.location.pathname}`;

// ---------- Entrar y crear cuenta ----------

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: clean(email), password });
  check(error);
}

// "confirmEmail": hay que escribir el código que llega por correo. Si el correo ya tenía cuenta, el servidor
// no lo dice (para que nadie averigüe quién usa Grimorio) y tampoco manda código.
export async function signUp(email: string, password: string): Promise<"signedIn" | "confirmEmail"> {
  rememberReturn(window.location.hash);
  const { data, error } = await client().auth.signUp({
    email: clean(email),
    password,
    options: { emailRedirectTo: appUrl() },
  });
  check(error);
  return data.session ? "signedIn" : "confirmEmail";
}

export async function resendSignUpCode(email: string): Promise<void> {
  const { error } = await client().auth.resend({
    type: "signup",
    email: clean(email),
    options: { emailRedirectTo: appUrl() },
  });
  check(error);
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  const { error } = await client().auth.verifyOtp({ email: clean(email), token: code, type: "email" });
  check(error);
}

export async function signInWithGoogle(): Promise<void> {
  rememberReturn(window.location.hash);
  const { error } = await client().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: appUrl(), queryParams: { prompt: "select_account" } },
  });
  check(error);
}

// Qué está encendido en Supabase: el botón de Google aparece solo cuando ya se configuró.
export async function googleEnabled(): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_KEY;
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

// ---------- Contraseña ----------

export async function requestPasswordReset(email: string): Promise<void> {
  rememberReturn("#/ajustes");
  const { error } = await client().auth.resetPasswordForEmail(clean(email), { redirectTo: appUrl() });
  check(error);
}

// Con el código correcto la sesión queda abierta; después se elige la contraseña nueva.
export async function confirmPasswordReset(email: string, code: string): Promise<void> {
  const { error } = await client().auth.verifyOtp({ email: clean(email), token: code, type: "recovery" });
  check(error);
}

// Pone la contraseña nueva y cierra la sesión en los demás aparatos (por si alguien más había entrado).
export async function setNewPassword(password: string): Promise<void> {
  const { error } = await client().auth.updateUser({ password });
  check(error);
  await client().auth.signOut({ scope: "others" });
}

export async function changePassword(email: string, current: string, next: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: clean(email), password: current });
  if (error?.code === "invalid_credentials") throw new Error("Tu contraseña actual no es correcta.");
  check(error);
  await setNewPassword(next);
}

// ---------- Salir ----------

export async function signOut(options: { clearDevice: boolean; everywhere?: boolean }): Promise<void> {
  const { error } = await client().auth.signOut({ scope: options.everywhere ? "global" : "local" });
  if (error && options.everywhere) throw new AuthFailure(error);
  if (options.clearDevice) await clearLocalData();
}

// ---------- Borrar la cuenta ----------

// El servidor pide haber entrado hace menos de 15 minutos. Con contraseña, se vuelve a entrar aquí mismo;
// con Google, la pantalla ofrece entrar otra vez.
export async function deleteAccount(userId: string, email: string, password: string | null): Promise<void> {
  if (password !== null) {
    const { error } = await client().auth.signInWithPassword({ email: clean(email), password });
    if (error?.code === "invalid_credentials") throw new Error("La contraseña no es correcta.");
    check(error);
  }
  // Las imágenes de los mapas van primero: cuando la mesa ya no existe, nadie tiene permiso de borrarlas.
  const { data: tables, error: tablesError } = await client().from("game_tables").select("id").eq("dm", userId);
  check(tablesError);
  for (const table of tables ?? []) await removeTableMapFiles(String(table.id));

  const { error } = await client().rpc("delete_my_account");
  if (error) {
    if (/delete_my_account|schema cache/i.test(error.message)) {
      throw new Error("Falta correr supabase/seguridad.sql en Supabase para poder borrar cuentas.");
    }
    throw new AuthFailure(error);
  }
  await client().auth.signOut({ scope: "local" });
  await clearLocalData();
}
