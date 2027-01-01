import { useEffect, useState } from "react";
import {
  battleMapSchema,
  defaultTokenColor,
  mapTokenSchema,
  type BattleMap,
  type MapToken,
  type TokenKind,
} from "../models/battleMap";
import { limitsFor } from "../models/plan";
import { compressMapImage } from "../ui/maps/compressImage";
import { supabase } from "./supabaseClient";
import { MAP_BUCKET } from "./mapFiles";
import { changesTopic } from "./realtimeTopic";

// Mapas de batalla de la mesa y sus fichas (requiere supabase/mapas.sql).

function client() {
  if (!supabase) throw new Error("La nube no está configurada.");
  return supabase;
}

function fail(action: string, message: string): never {
  const spanish = /[áéíóúñ¿]|mesa|DM|mapa|ficha/i.test(message);
  if (/relation .* does not exist|schema cache|bucket not found/i.test(message)) {
    throw new Error(`No se pudo ${action}: falta correr supabase/mapas.sql en Supabase.`);
  }
  throw new Error(spanish ? message : `No se pudo ${action}: ${message}`);
}

// ---------- Mapas ----------

export async function listMaps(tableId: string): Promise<BattleMap[]> {
  const { data, error } = await client()
    .from("table_maps")
    .select("*")
    .eq("table_id", tableId)
    .order("created_at", { ascending: true });
  if (error) fail("cargar los mapas", error.message);
  return battleMapSchema.array().parse(data);
}

// Solo el DM: comprime la imagen, la sube al almacenamiento y registra el mapa.
export async function uploadMap(tableId: string, file: File, name: string, mapCount: number): Promise<BattleMap> {
  const limits = limitsFor();
  if (mapCount >= limits.mapsPerTable) {
    throw new Error(`Tu plan permite ${limits.mapsPerTable} mapas por mesa. Borra alguno para subir otro.`);
  }
  const image = await compressMapImage(file, limits.mapImageMaxSide);
  const extension = image.blob.type === "image/jpeg" ? "jpg" : "webp";
  const path = `${tableId}/${crypto.randomUUID()}.${extension}`;
  const storage = client().storage.from(MAP_BUCKET);
  const upload = await storage.upload(path, image.blob, { contentType: image.blob.type, upsert: false });
  if (upload.error) fail("subir la imagen", upload.error.message);

  const cleanName = name.trim().slice(0, 60) || file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Mapa";
  // Cuadros de unos 70 px como punto de partida; el DM los ajusta para que coincidan con el dibujo.
  const { data, error } = await client()
    .from("table_maps")
    .insert({ table_id: tableId, name: cleanName, image_path: path, width: image.width, height: image.height })
    .select()
    .single();
  if (error) {
    await storage.remove([path]); // que no quede una imagen huérfana
    fail("guardar el mapa", error.message);
  }
  return battleMapSchema.parse(data);
}

export type MapSettings = Partial<
  Pick<
    BattleMap,
    | "name"
    | "grid_size"
    | "grid_offset_x"
    | "grid_offset_y"
    | "show_grid"
    | "fog_enabled"
    | "fog_revealed"
    | "difficult"
    | "drawings"
    | "walls"
  >
>;

export async function updateMap(mapId: string, settings: MapSettings): Promise<void> {
  const { error } = await client().from("table_maps").update(settings).eq("id", mapId);
  if (error) {
    if (/drawings|walls/.test(error.message)) {
      throw new Error("No se pudo guardar el mapa: falta correr supabase/mapas-3.sql en Supabase.");
    }
    if (/fog_|difficult/.test(error.message)) {
      throw new Error("No se pudo guardar el mapa: falta correr supabase/mapas-2.sql en Supabase.");
    }
    fail("guardar el mapa", error.message);
  }
}

// Borra el mapa, sus fichas (en cascada) y su imagen.
export async function deleteMap(map: BattleMap): Promise<void> {
  const { error } = await client().from("table_maps").delete().eq("id", map.id);
  if (error) fail("borrar el mapa", error.message);
  await client().storage.from(MAP_BUCKET).remove([map.image_path]);
  forgetImageUrl(map.image_path);
}

// El mapa que ven los jugadores (null = ninguno).
export async function setActiveMap(tableId: string, mapId: string | null): Promise<void> {
  const { error } = await client().from("game_tables").update({ active_map: mapId }).eq("id", tableId);
  if (error) fail("mostrar el mapa", error.message);
}

// Las imágenes son privadas: se piden con un enlace firmado que dura una hora.
const urlCache = new Map<string, { url: string; expires: number }>();

function forgetImageUrl(path: string) {
  urlCache.delete(path);
}

export async function mapImageUrl(path: string): Promise<string> {
  const cached = urlCache.get(path);
  if (cached && cached.expires > Date.now() + 60_000) return cached.url;
  const { data, error } = await client().storage.from(MAP_BUCKET).createSignedUrl(path, 3600);
  if (error || !data) fail("cargar la imagen del mapa", error?.message ?? "sin enlace");
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 3600_000 });
  return data.signedUrl;
}

// ---------- Fichas ----------

export async function listTokens(tableId: string): Promise<MapToken[]> {
  const { data, error } = await client().from("map_tokens").select("*").eq("table_id", tableId);
  if (error) fail("cargar las fichas", error.message);
  return mapTokenSchema.array().parse(data);
}

export interface NewToken {
  mapId: string;
  tableId: string;
  kind: TokenKind;
  label: string;
  x: number;
  y: number;
  size?: number;
  color?: string;
  userId?: string | null; // la ficha propia del jugador
  hidden?: boolean;
  entryId?: string | null; // su lugar en la iniciativa (supabase/mapas-2.sql)
}

export async function addToken(token: NewToken): Promise<void> {
  const userId = token.kind === "player" ? (token.userId ?? null) : null;
  const { error } = await client()
    .from("map_tokens")
    .insert({
      map_id: token.mapId,
      table_id: token.tableId,
      user_id: userId,
      kind: token.kind,
      label: token.label.trim().slice(0, 40) || "Ficha",
      color: token.color ?? defaultTokenColor(token.kind, userId),
      x: token.x,
      y: token.y,
      size: token.size ?? 1,
      hidden: token.hidden ?? false,
      ...(token.entryId ? { entry_id: token.entryId } : {}),
    });
  if (error) {
    if (/duplicate key|unique/i.test(error.message)) throw new Error("Ya tienes tu ficha en este mapa.");
    if (/entry_id/.test(error.message)) {
      throw new Error("No se pudo poner la ficha: falta correr supabase/mapas-2.sql en Supabase.");
    }
    fail("poner la ficha", error.message);
  }
}

// Mover: el DM cualquiera, el jugador solo la suya (lo revisa el servidor).
export async function moveToken(tokenId: string, x: number, y: number): Promise<void> {
  const { error } = await client().rpc("move_map_token", { p_token: tokenId, p_x: x, p_y: y });
  if (error) fail("mover la ficha", error.message);
}

export type TokenChanges = Partial<Pick<MapToken, "label" | "color" | "size" | "hidden" | "entry_id">>;

// Solo el DM: nombre, color, tamaño o esconder.
export async function updateToken(tokenId: string, changes: TokenChanges): Promise<void> {
  const { error } = await client()
    .from("map_tokens")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("id", tokenId);
  if (error) {
    if (/entry_id/.test(error.message)) {
      throw new Error("No se pudo cambiar la ficha: falta correr supabase/mapas-2.sql en Supabase.");
    }
    fail("cambiar la ficha", error.message);
  }
}

export async function deleteToken(tokenId: string): Promise<void> {
  const { error } = await client().from("map_tokens").delete().eq("id", tokenId);
  if (error) fail("quitar la ficha", error.message);
}

// Solo el DM: al terminar la pelea, quita los enemigos (o todas las fichas) de un mapa.
export async function clearTokens(mapId: string, which: "enemies" | "all"): Promise<void> {
  let query = client().from("map_tokens").delete().eq("map_id", mapId);
  if (which === "enemies") query = query.neq("kind", "player");
  const { error } = await query;
  if (error) fail("limpiar las fichas", error.message);
}

// ---------- En vivo ----------

// Mapas y fichas de la mesa, al día: se recargan cuando alguien cambia algo y al volver a la app.
// activeMap: el que muestra el DM. Los jugadores solo reciben ese (supabase/seguridad.sql),
// así que al cambiar hay que volver a pedirlo.
export function useTableMapsLive(tableId: string | null, activeMap: string | null) {
  const [maps, setMaps] = useState<BattleMap[] | null>(null);
  const [tokens, setTokens] = useState<MapToken[]>([]);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!tableId) return;
    let cancelled = false;
    Promise.all([listMaps(tableId), listTokens(tableId)])
      .then(([mapList, tokenList]) => {
        if (cancelled) return;
        setMaps(mapList);
        setTokens(tokenList);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los mapas.");
      });
    return () => {
      cancelled = true;
    };
  }, [tableId, reloadKey, activeMap]);

  useEffect(() => {
    if (!supabase || !tableId) return;
    const realtime = supabase;
    const reload = () => setReloadKey((key) => key + 1);
    const channel = realtime
      .channel(changesTopic(`mapas:${tableId}`))
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_tokens", filter: `table_id=eq.${tableId}` },
        reload,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_maps", filter: `table_id=eq.${tableId}` },
        reload,
      )
      // Supabase no deja filtrar los avisos de borrado por mesa: sin esto, "Limpiar enemigos"
      // no se veía hasta recargar la página. Se escuchan todos y se recarga.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "map_tokens" }, reload)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "table_maps" }, reload)
      .subscribe();
    // Por si un aviso no llega: se pone al día cada 15 segundos mientras la pantalla está a la vista.
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 15000);
    // Al regresar a la app (después de una llamada o un mensaje) se pone al día.
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(poll);
      void realtime.removeChannel(channel);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tableId]);

  return {
    maps,
    tokens,
    error,
    reload: () => setReloadKey((key) => key + 1),
    // Para que una ficha se vea en su lugar nuevo al instante, antes de que conteste la nube.
    setTokensLocal: setTokens,
    // Igual para el mapa: al ajustar la cuadrícula el DM la ve cambiar sin esperar a la nube.
    setMapsLocal: setMaps,
  };
}

export function useMapImage(path: string | null): { url: string | null; error: string } {
  const [state, setState] = useState<{ path: string | null; url: string | null; error: string }>({
    path: null,
    url: null,
    error: "",
  });
  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    mapImageUrl(path)
      .then((url) => {
        if (!cancelled) setState({ path, url, error: "" });
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setState({
            path,
            url: null,
            error: loadError instanceof Error ? loadError.message : "No se pudo cargar el mapa.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return state.path === path ? { url: state.url, error: state.error } : { url: null, error: "" };
}
