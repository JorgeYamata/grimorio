import { liveQuery } from "dexie";
import { useSyncExternalStore } from "react";
import { db, getMeta } from "../db/database";
import { receiveAwards, type ReceivedAward } from "./awardsSync";
import { supabaseRemote } from "./cloudRemote";
import { belongsToAnotherAccount, clearLocalData, META_LAST_SYNC, syncAll, type SyncResult } from "./syncEngine";
import { supabase } from "./supabaseClient";
import { refreshSharedPacks } from "./tablePacksApi";

// Estado de la nube que ven las pantallas. Vive fuera de React para que haya uno solo en toda la app.
export type CloudStatus = "disabled" | "signedOut" | "idle" | "syncing" | "offline" | "error" | "otherAccount";

export interface CloudState {
  status: CloudStatus;
  email: string | null;
  userId: string | null;
  lastSync: string | null;
  message: string;
  lastResult: SyncResult | null;
  received: ReceivedAward[]; // lo que el DM dio y llegó en esta sesión (para avisar al jugador)
}

let state: CloudState = {
  status: supabase ? "signedOut" : "disabled",
  email: null,
  userId: null,
  lastSync: null,
  message: "",
  lastResult: null,
  received: [],
};
const listeners = new Set<() => void>();

function setState(changes: Partial<CloudState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

export function useCloudState(): CloudState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

// ---------- Sincronización ----------

let running = false;
let pending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

// Pide sincronizar dentro de un momento; si llegan varios pedidos seguidos, se hace una sola vez.
export function requestSync(delayMs = 1500) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delayMs);
}

export async function syncNow(): Promise<void> {
  if (!supabase || !state.userId) return;
  if (!navigator.onLine) {
    setState({ status: "offline", message: "" });
    return;
  }
  if (running) {
    pending = true; // ya hay una en curso: se repite al terminar
    return;
  }
  if (await belongsToAnotherAccount(state.userId)) {
    setState({ status: "otherAccount", message: "" });
    return;
  }

  running = true;
  setState({ status: "syncing", message: "" });
  try {
    const result = await syncAll(supabaseRemote(supabase, state.userId), state.userId);
    const received = await receiveAwards(supabase, state.userId);
    try {
      await refreshSharedPacks();
    } catch (packError) {
      result.errors.push(
        `Paquetes de la mesa: ${packError instanceof Error ? packError.message : "no se pudieron leer"}`,
      );
    }
    if (received.length > 0) setState({ received: [...state.received, ...received] });
    setState({
      status: "idle",
      lastSync: (await getMeta(META_LAST_SYNC)) ?? null,
      lastResult: result,
      message:
        result.errors.length > 0 ? `Algunos datos de la nube no se pudieron leer: ${result.errors.join("; ")}` : "",
    });
  } catch (error) {
    setState({ status: "error", message: error instanceof Error ? error.message : "No se pudo sincronizar." });
  } finally {
    running = false;
    if (pending) {
      pending = false;
      requestSync(500);
    }
  }
}

export function dismissReceived() {
  setState({ received: [] });
}

// ---------- Cuenta ----------

async function applySession(user: { id: string; email?: string } | null) {
  if (!user) {
    setState({ status: supabase ? "signedOut" : "disabled", email: null, userId: null, lastResult: null });
    return;
  }
  setState({
    email: user.email ?? null,
    userId: user.id,
    lastSync: (await getMeta(META_LAST_SYNC)) ?? null,
    status: "idle",
  });
  requestSync(0);
}

export async function signIn(email: string, password: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(translateAuthError(error.message));
}

export async function signUp(email: string, password: string): Promise<"signedIn" | "confirmEmail"> {
  if (!supabase) return "signedIn";
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(translateAuthError(error.message));
  return data.session ? "signedIn" : "confirmEmail";
}

export async function signOut(clearDevice: boolean): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
  if (clearDevice) await clearLocalData();
}

// Cuando el dispositivo tenía datos de otra cuenta: se borran y se bajan los de esta.
export async function replaceLocalWithCloud(): Promise<void> {
  await clearLocalData();
  setState({ status: "idle" });
  await syncNow();
}

function translateAuthError(message: string): string {
  const known: [RegExp, string][] = [
    [/invalid login credentials/i, "Correo o contraseña incorrectos."],
    [/already registered|already exists/i, "Ya existe una cuenta con ese correo. Inicia sesión."],
    [/password should be at least/i, "La contraseña debe tener al menos 6 caracteres."],
    [/email not confirmed/i, "Falta confirmar el correo. Revisa tu bandeja de entrada."],
    [/invalid.*email|email.*invalid/i, "Ese correo no es válido."],
    [/rate limit|too many/i, "Demasiados intentos. Espera un momento y vuelve a intentar."],
    [/fetch|network/i, "No hay conexión con el servidor."],
  ];
  return known.find(([pattern]) => pattern.test(message))?.[1] ?? message;
}

// ---------- Arranque ----------

// Se llama una vez al abrir la app. Sincroniza al iniciar sesión, al volver internet,
// al regresar a la app y unos segundos después de cada cambio.
export function startCloudSync(): () => void {
  if (!supabase) return () => {};
  const client = supabase;

  void client.auth.getSession().then(({ data }) => applySession(data.session?.user ?? null));
  const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
      void applySession(session?.user ?? null);
    }
  });

  const onOnline = () => requestSync(0);
  const onOffline = () => state.userId && setState({ status: "offline" });
  const onVisible = () => document.visibilityState === "visible" && requestSync(0);
  // Revisa cada minuto mientras la app está a la vista (así llega lo que da el DM sin recargar).
  const poll = setInterval(() => {
    if (document.visibilityState === "visible" && state.userId && navigator.onLine) requestSync(0);
  }, 60_000);

  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  document.addEventListener("visibilitychange", onVisible);

  // "Firma" de los datos locales: cambia cuando se crea, edita o borra algo.
  let firstEmission = true;
  const changes = liveQuery(async () => {
    const [last, count, spells, subclasses, feats, items, tombstones] = await Promise.all([
      db.characters.orderBy("updatedAt").last(),
      db.characters.count(),
      db.spells.toArray(),
      db.subclasses.toArray(),
      db.feats.toArray(),
      db.items.toArray(),
      db.tombstones.count(),
    ]);
    const versions = (items: { updatedAt?: string | null }[]) => items.map((item) => item.updatedAt).join(",");
    return `${last?.updatedAt}|${count}|${versions(spells)}|${versions(subclasses)}|${versions(feats)}|${versions(items)}|${tombstones}`;
  }).subscribe(() => {
    if (firstEmission) {
      firstEmission = false;
      return;
    }
    if (state.userId) requestSync();
  });

  return () => {
    authListener.subscription.unsubscribe();
    changes.unsubscribe();
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    document.removeEventListener("visibilitychange", onVisible);
    clearTimeout(timer);
    clearInterval(poll);
  };
}
