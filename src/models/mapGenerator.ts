import type { Wall } from "./battleMap";

// Generador de mapas con semilla: la misma semilla da siempre el mismo mapa, sin internet y sin IA.
// Arma una cuadrícula de casillas; luego src/ui/maps/renderGeneratedMap.ts la dibuja con el estilo de Grimorio.

export type GeneratedKind = "dungeon" | "cave" | "forest";

export const GENERATED_KINDS: { value: GeneratedKind; label: string }[] = [
  { value: "dungeon", label: "Mazmorra" },
  { value: "cave", label: "Cueva" },
  { value: "forest", label: "Bosque" },
];

export const GENERATED_SIZES: { label: string; cols: number; rows: number }[] = [
  { label: "Chico (20 × 14)", cols: 20, rows: 14 },
  { label: "Mediano (30 × 20)", cols: 30, rows: 20 },
  { label: "Grande (40 × 28)", cols: 40, rows: 28 },
];

// Casillas. Las sólidas (roca, árbol) no se pueden cruzar; agua, escombros y maleza son terreno difícil.
export const TILE = {
  rock: 0,
  floor: 1,
  water: 2,
  rubble: 3,
  tree: 4,
  grass: 5,
  bush: 6,
  path: 7,
} as const;
export type Tile = (typeof TILE)[keyof typeof TILE];

export interface GeneratedMap {
  kind: GeneratedKind;
  seed: string;
  cols: number;
  rows: number;
  tiles: Tile[]; // fila por fila: tiles[y * cols + x]
}

export function isSolid(tile: Tile): boolean {
  return tile === TILE.rock || tile === TILE.tree;
}

export function isDifficult(tile: Tile): boolean {
  return tile === TILE.water || tile === TILE.rubble || tile === TILE.bush;
}

// Números al azar que se repiten con la misma semilla (mulberry32 sobre un hash del texto).
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Una semilla fácil de leer y de compartir: "lobo-plata-427".
export function randomSeed(random: () => number = Math.random): string {
  const a = ["lobo", "runa", "cripta", "niebla", "ámbar", "cuervo", "torre", "raíz", "hiedra", "brasa"];
  const b = ["plata", "roja", "antigua", "oculta", "fría", "rota", "hueca", "negra", "viva", "lunar"];
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];
  return `${pick(a)}-${pick(b)}-${Math.floor(random() * 900) + 100}`;
}

export function generateMap(kind: GeneratedKind, cols: number, rows: number, seed: string): GeneratedMap {
  const random = seededRandom(`${kind}:${cols}x${rows}:${seed}`);
  const tiles =
    kind === "dungeon"
      ? dungeon(cols, rows, random)
      : kind === "cave"
        ? cave(cols, rows, random)
        : forest(cols, rows, random);
  return { kind, seed, cols, rows, tiles };
}

const int = (random: () => number, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

// ---------- Mazmorra: salas unidas por pasillos ----------
interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
}

function dungeon(cols: number, rows: number, random: () => number): Tile[] {
  const tiles: Tile[] = new Array(cols * rows).fill(TILE.rock);
  const set = (x: number, y: number, tile: Tile) => {
    if (x > 0 && y > 0 && x < cols - 1 && y < rows - 1) tiles[y * cols + x] = tile;
  };
  const rooms: Room[] = [];
  const target = Math.round((cols * rows) / 55);
  for (let attempt = 0; attempt < 200 && rooms.length < target; attempt += 1) {
    const w = int(random, 4, Math.min(9, cols - 4));
    const h = int(random, 3, Math.min(7, rows - 4));
    const room = { x: int(random, 1, cols - w - 2), y: int(random, 1, rows - h - 2), w, h };
    const overlaps = rooms.some(
      (other) =>
        room.x <= other.x + other.w + 1 &&
        other.x <= room.x + room.w + 1 &&
        room.y <= other.y + other.h + 1 &&
        other.y <= room.y + room.h + 1,
    );
    if (!overlaps) rooms.push(room);
  }
  for (const room of rooms) {
    for (let y = room.y; y < room.y + room.h; y += 1)
      for (let x = room.x; x < room.x + room.w; x += 1) set(x, y, TILE.floor);
  }
  // Pasillos: cada sala con la siguiente (de izquierda a derecha) y un par de atajos.
  const center = (room: Room) => ({ x: Math.floor(room.x + room.w / 2), y: Math.floor(room.y + room.h / 2) });
  const sorted = [...rooms].sort((a, b) => a.x - b.x);
  const corridor = (a: Room, b: Room) => {
    const from = center(a);
    const to = center(b);
    const horizontalFirst = random() < 0.5;
    const corner = horizontalFirst ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
    for (const [p, q] of [
      [from, corner],
      [corner, to],
    ]) {
      for (let x = Math.min(p.x, q.x); x <= Math.max(p.x, q.x); x += 1) set(x, p.y, TILE.floor);
      for (let y = Math.min(p.y, q.y); y <= Math.max(p.y, q.y); y += 1) set(p.x, y, TILE.floor);
    }
  };
  for (let i = 1; i < sorted.length; i += 1) corridor(sorted[i - 1], sorted[i]);
  for (let extra = 0; extra < Math.min(2, sorted.length - 2); extra += 1) {
    corridor(sorted[int(random, 0, sorted.length - 1)], sorted[int(random, 0, sorted.length - 1)]);
  }
  // Detalles: escombros sueltos y, a veces, un charco en una sala.
  for (const room of rooms) {
    if (random() < 0.3) {
      const cx = int(random, room.x, room.x + room.w - 1);
      const cy = int(random, room.y, room.y + room.h - 1);
      for (let y = cy - 1; y <= cy + 1; y += 1)
        for (let x = cx - 1; x <= cx + 1; x += 1) {
          if (tiles[y * cols + x] === TILE.floor && random() < 0.7) set(x, y, TILE.water);
        }
    }
    const rubble = int(random, 0, 3);
    for (let i = 0; i < rubble; i += 1) {
      set(int(random, room.x, room.x + room.w - 1), int(random, room.y, room.y + room.h - 1), TILE.rubble);
    }
  }
  return tiles;
}

// ---------- Cueva: autómata celular, se queda la parte conectada más grande ----------
function cave(cols: number, rows: number, random: () => number): Tile[] {
  let solid = Array.from({ length: cols * rows }, (_, index) => {
    const x = index % cols;
    const y = Math.floor(index / cols);
    return x === 0 || y === 0 || x === cols - 1 || y === rows - 1 || random() < 0.42;
  });
  for (let step = 0; step < 5; step += 1) {
    solid = solid.map((_, index) => {
      const x = index % cols;
      const y = Math.floor(index / cols);
      if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) return true;
      let walls = 0;
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) if (solid[(y + dy) * cols + x + dx]) walls += 1;
      return walls >= 5;
    });
  }
  const tiles: Tile[] = solid.map((rock) => (rock ? TILE.rock : TILE.floor));
  keepLargestRegion(tiles, cols, rows);
  // Pozas de agua y rocas sueltas.
  const floors = tiles.flatMap((tile, index) => (tile === TILE.floor ? [index] : []));
  for (let pool = 0; pool < Math.max(1, Math.round(floors.length / 180)); pool += 1) {
    const start = floors[int(random, 0, floors.length - 1)];
    spread(tiles, cols, rows, start, int(random, 3, 9), TILE.water, random);
  }
  for (let i = 0; i < Math.round(floors.length / 40); i += 1) {
    const index = floors[int(random, 0, floors.length - 1)];
    if (tiles[index] === TILE.floor) tiles[index] = TILE.rubble;
  }
  return tiles;
}

// ---------- Bosque: claro con árboles, maleza, un sendero y un estanque ----------
function forest(cols: number, rows: number, random: () => number): Tile[] {
  const tiles: Tile[] = new Array(cols * rows).fill(TILE.grass);
  for (let i = 0; i < tiles.length; i += 1) {
    const roll = random();
    if (roll < 0.1) tiles[i] = TILE.tree;
    else if (roll < 0.17) tiles[i] = TILE.bush;
  }
  // Bosquecillos: algunos árboles crecen juntos.
  for (let grove = 0; grove < Math.round((cols * rows) / 90); grove += 1) {
    spread(tiles, cols, rows, int(random, 0, tiles.length - 1), int(random, 3, 7), TILE.tree, random);
  }
  // Estanque.
  spread(
    tiles,
    cols,
    rows,
    int(random, 2, rows - 3) * cols + int(random, 2, cols - 3),
    int(random, 5, 12),
    TILE.water,
    random,
  );
  // Sendero de un lado a otro (se despeja todo lo que toca).
  let y = int(random, 2, rows - 3);
  for (let x = 0; x < cols; x += 1) {
    tiles[y * cols + x] = TILE.path;
    if (y + 1 < rows && random() < 0.6) tiles[(y + 1) * cols + x] = TILE.path;
    const turn = random();
    if (turn < 0.25 && y > 1) y -= 1;
    else if (turn > 0.75 && y < rows - 2) y += 1;
    tiles[y * cols + x] = TILE.path;
  }
  return tiles;
}

// Crece una mancha de un tipo de casilla desde un punto (pozas, bosquecillos).
function spread(
  tiles: Tile[],
  cols: number,
  rows: number,
  start: number,
  amount: number,
  tile: Tile,
  random: () => number,
) {
  const frontier = [start];
  let placed = 0;
  while (frontier.length > 0 && placed < amount) {
    const index = frontier.splice(Math.floor(random() * frontier.length), 1)[0];
    const x = index % cols;
    const y = Math.floor(index / cols);
    if (x <= 0 || y <= 0 || x >= cols - 1 || y >= rows - 1) continue;
    if (tiles[index] === TILE.rock || tiles[index] === tile) continue;
    tiles[index] = tile;
    placed += 1;
    frontier.push(index - 1, index + 1, index - cols, index + cols);
  }
}

// En la cueva, las partes sueltas que no se pueden alcanzar se vuelven roca.
function keepLargestRegion(tiles: Tile[], cols: number, rows: number) {
  const region = new Array(tiles.length).fill(-1);
  let best = -1;
  let bestSize = 0;
  let id = 0;
  for (let start = 0; start < tiles.length; start += 1) {
    if (isSolid(tiles[start]) || region[start] !== -1) continue;
    const stack = [start];
    region[start] = id;
    let size = 0;
    while (stack.length) {
      const index = stack.pop()!;
      size += 1;
      const x = index % cols;
      const y = Math.floor(index / cols);
      const next = [
        x > 0 ? index - 1 : -1,
        x < cols - 1 ? index + 1 : -1,
        y > 0 ? index - cols : -1,
        y < rows - 1 ? index + cols : -1,
      ];
      for (const n of next) {
        if (n >= 0 && region[n] === -1 && !isSolid(tiles[n])) {
          region[n] = id;
          stack.push(n);
        }
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = id;
    }
    id += 1;
  }
  for (let i = 0; i < tiles.length; i += 1) if (!isSolid(tiles[i]) && region[i] !== best) tiles[i] = TILE.rock;
}

// ---------- Lo que el mapa le pasa al tablero ----------

// Paredes: los bordes entre una casilla que se puede pisar y una sólida (o el borde del mapa),
// unidos en tramos largos para que pesen poco.
export function wallsOf(map: GeneratedMap): Wall[] {
  const { cols, rows, tiles } = map;
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && !isSolid(tiles[y * cols + x]);
  const walls: Wall[] = [];
  // Bordes horizontales (entre la fila y-1 y la fila y).
  for (let y = 0; y <= rows; y += 1) {
    let start = -1;
    for (let x = 0; x <= cols; x += 1) {
      const edge = x < cols && open(x, y - 1) !== open(x, y);
      if (edge && start < 0) start = x;
      if (!edge && start >= 0) {
        walls.push({ x1: start, y1: y, x2: x, y2: y });
        start = -1;
      }
    }
  }
  // Bordes verticales (entre la columna x-1 y la columna x).
  for (let x = 0; x <= cols; x += 1) {
    let start = -1;
    for (let y = 0; y <= rows; y += 1) {
      const edge = y < rows && open(x - 1, y) !== open(x, y);
      if (edge && start < 0) start = y;
      if (!edge && start >= 0) {
        walls.push({ x1: x, y1: start, x2: x, y2: y });
        start = -1;
      }
    }
  }
  return walls;
}

export function difficultOf(map: GeneratedMap): string[] {
  return map.tiles.flatMap((tile, index) =>
    isDifficult(tile) ? [`${index % map.cols},${Math.floor(index / map.cols)}`] : [],
  );
}

// Tamaño de cada cuadro al dibujarlo: que la imagen no pase del límite del plan.
export function cellPixels(cols: number, rows: number, maxSide: number): number {
  return Math.max(24, Math.min(80, Math.floor(maxSide / Math.max(cols, rows))));
}
