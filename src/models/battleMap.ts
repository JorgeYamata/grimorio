import { z } from "zod";

// Mapas de batalla de una mesa y sus fichas (tablas table_maps y map_tokens, ver supabase/mapas.sql).
// Las posiciones de las fichas se guardan en cuadros de la cuadrícula (no en píxeles), así una
// batalla a medias se ve igual en cualquier pantalla y en la siguiente sesión.

export const battleMapSchema = z.object({
  id: z.string(),
  table_id: z.string(),
  name: z.string(),
  image_path: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  grid_size: z.number(),
  grid_offset_x: z.number(),
  grid_offset_y: z.number(),
  show_grid: z.boolean(),
  created_at: z.string(),
});
export type BattleMap = z.infer<typeof battleMapSchema>;

export const TOKEN_KINDS = ["player", "enemy", "npc"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

export const mapTokenSchema = z.object({
  id: z.string(),
  map_id: z.string(),
  table_id: z.string(),
  user_id: z.string().nullable(),
  kind: z.enum(TOKEN_KINDS),
  label: z.string(),
  color: z.string(),
  x: z.number(),
  y: z.number(),
  size: z.number(),
  hidden: z.boolean(),
  updated_at: z.string(),
});
export type MapToken = z.infer<typeof mapTokenSchema>;

export interface GridSpec {
  grid_size: number;
  grid_offset_x: number;
  grid_offset_y: number;
}

export interface Point {
  x: number;
  y: number;
}

// Límites que acepta la base de datos (supabase/mapas.sql).
export const GRID_SIZE_MIN = 8;
export const GRID_SIZE_MAX = 600;
export const TOKEN_SIZE_MIN = 0.5;
export const TOKEN_SIZE_MAX = 6;
export const MAP_NAME_MAX = 60;
export const TOKEN_LABEL_MAX = 40;

// Tamaños de criatura → cuadros que ocupa su ficha.
export const CREATURE_SIZES: { label: string; size: number }[] = [
  { label: "Diminuto", size: 0.5 },
  { label: "Pequeño o mediano", size: 1 },
  { label: "Grande", size: 2 },
  { label: "Enorme", size: 3 },
  { label: "Gargantuesco", size: 4 },
];

// Colores para las fichas: aqua y lila para jugadores, coral y ámbar para enemigos, gris para PNJ.
export const PLAYER_COLORS = ["#6fe3d2", "#b18ce0", "#7cc4f0", "#9fd67a", "#f0c36a", "#f29bc0"];
export const ENEMY_COLOR = "#e8695a";
export const NPC_COLOR = "#c9d1d5";

// Un color estable por jugador, para que su ficha se vea siempre igual.
export function playerColor(userId: string): string {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PLAYER_COLORS[hash % PLAYER_COLORS.length];
}

export function defaultTokenColor(kind: TokenKind, userId: string | null): string {
  if (kind === "player" && userId) return playerColor(userId);
  return kind === "npc" ? NPC_COLOR : ENEMY_COLOR;
}

// Iniciales para dibujar dentro de la ficha: "Ullr" → "Ul", "Goblin 2" → "G2", "Gran Dragón" → "GD".
export function tokenInitials(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2);
  const last = words[words.length - 1];
  if (/^\d+$/.test(last)) return `${words[0][0].toUpperCase()}${last.slice(0, 2)}`;
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

// Píxel de la imagen → posición en cuadros (con decimales).
export function imageToGrid(point: Point, grid: GridSpec): Point {
  return {
    x: (point.x - grid.grid_offset_x) / grid.grid_size,
    y: (point.y - grid.grid_offset_y) / grid.grid_size,
  };
}

// Posición en cuadros → píxel de la imagen.
export function gridToImage(point: Point, grid: GridSpec): Point {
  return {
    x: grid.grid_offset_x + point.x * grid.grid_size,
    y: grid.grid_offset_y + point.y * grid.grid_size,
  };
}

// Al soltar una ficha se acomoda al cuadro más cercano: se usa su centro para que una ficha
// Grande (2×2) caiga donde el jugador la soltó. Las diminutas se acomodan a medio cuadro.
export function snapToGrid(center: Point, size: number): Point {
  const step = size < 1 ? 0.5 : 1;
  return {
    x: noNegativeZero(Math.round((center.x - size / 2) / step) * step),
    y: noNegativeZero(Math.round((center.y - size / 2) / step) * step),
  };
}

// Math.round(-0.2) da -0; se guarda como 0 para no tener dos ceros distintos.
function noNegativeZero(value: number): number {
  return value === 0 ? 0 : value;
}

// El cuadro donde se tocó (para "Poner mi ficha"): esquina de una ficha de ese tamaño centrada ahí.
export function cellAt(gridPoint: Point, size = 1): Point {
  return snapToGrid(gridPoint, size);
}

// Que una ficha no quede fuera del mapa.
export function clampToMap(position: Point, size: number, map: GridSpec & { width: number; height: number }): Point {
  const minX = Math.ceil(-map.grid_offset_x / map.grid_size);
  const minY = Math.ceil(-map.grid_offset_y / map.grid_size);
  const maxX = Math.floor((map.width - map.grid_offset_x) / map.grid_size - size);
  const maxY = Math.floor((map.height - map.grid_offset_y) / map.grid_size - size);
  return {
    x: noNegativeZero(Math.min(Math.max(position.x, minX), Math.max(minX, maxX))),
    y: noNegativeZero(Math.min(Math.max(position.y, minY), Math.max(minY, maxY))),
  };
}

// Escala para que el mapa completo quepa en la pantalla.
export function fitScale(
  viewport: { width: number; height: number },
  image: { width: number; height: number },
): number {
  if (image.width <= 0 || image.height <= 0 || viewport.width <= 0 || viewport.height <= 0) return 1;
  return Math.min(viewport.width / image.width, viewport.height / image.height);
}

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 6;

export function clampZoom(scale: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
}

// Acercar o alejar dejando quieto el punto bajo el dedo o el ratón.
export function zoomAround(
  view: { scale: number; x: number; y: number },
  nextScale: number,
  anchor: Point,
): { scale: number; x: number; y: number } {
  const scale = clampZoom(nextScale);
  const ratio = scale / view.scale;
  return { scale, x: anchor.x - (anchor.x - view.x) * ratio, y: anchor.y - (anchor.y - view.y) * ratio };
}

// Un lugar libre cerca del centro del mapa para una ficha nueva del DM.
export function freeSpotNear(start: Point, tokens: Pick<MapToken, "x" | "y">[]): Point {
  const taken = new Set(tokens.map((token) => `${Math.round(token.x)}:${Math.round(token.y)}`));
  for (let radius = 0; radius < 12; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const spot = { x: Math.round(start.x) + dx, y: Math.round(start.y) + dy };
        if (!taken.has(`${spot.x}:${spot.y}`)) return spot;
      }
    }
  }
  return { x: Math.round(start.x), y: Math.round(start.y) };
}

// El siguiente nombre libre para enemigos repetidos: "Goblin" → "Goblin 2", "Goblin 3"…
export function nextTokenLabel(base: string, tokens: Pick<MapToken, "label">[]): string {
  const name = base.trim().slice(0, TOKEN_LABEL_MAX - 3) || "Enemigo";
  const used = new Set(tokens.map((token) => token.label.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${name} ${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  return name;
}

// ---------- Movimiento en combate ----------
// Cada cuadro mide 5 pies. Las diagonales cuentan como un cuadro (la regla básica de 2014 y 2024).

export const FEET_PER_CELL = 5;

// Cuántos cuadros hay entre dos posiciones (contando diagonales como uno).
export function cellDistance(from: Point, to: Point): number {
  return Math.round(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)));
}

// Cuántos cuadros puede avanzar en su turno: su velocidad caminando, o el doble si usa la acción de Carrera.
export function movementCells(speedFeet: number, dashing: boolean): number {
  const feet = Math.max(0, speedFeet) * (dashing ? 2 : 1);
  return Math.floor(feet / FEET_PER_CELL);
}

// Clave para recordar en el aparato que el jugador ya movió su ficha en este turno.
export function turnMoveKey(tableId: string, round: number, turnId: string): string {
  return `grimorio:movio:${tableId}:${round}:${turnId}`;
}

// Clave para recordar que el jugador se levantó (estaba derribado) en este turno: gasta la mitad de su velocidad.
export function turnStoodKey(tableId: string, round: number, turnId: string): string {
  return `grimorio:levanto:${tableId}:${round}:${turnId}`;
}

// Cuadros que le quedan después de levantarse (cuesta la mitad de su velocidad, no de la Carrera).
export function cellsAfterStanding(cells: number, speedFeet: number): number {
  return Math.max(0, cells - Math.floor(speedFeet / 2 / FEET_PER_CELL));
}
