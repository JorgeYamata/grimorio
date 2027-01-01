import { isSolid, seededRandom, TILE, type GeneratedMap, type Tile } from "../../models/mapGenerator";

// Dibuja un mapa generado en un lienzo, con la paleta de Grimorio (piedra fría, agua aqua, verdes oscuros).
// La textura también sale de la semilla: el mismo mapa se ve igual cada vez.

const PALETTE: Record<Tile, string> = {
  [TILE.rock]: "#0c1416",
  [TILE.floor]: "#3b4749",
  [TILE.water]: "#1f5662",
  [TILE.rubble]: "#3b4749",
  [TILE.tree]: "#27402a",
  [TILE.grass]: "#2f4a2f",
  [TILE.bush]: "#2f4a2f",
  [TILE.path]: "#6a5a42",
};

export function renderGeneratedMap(map: GeneratedMap, cell: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = map.cols * cell;
  canvas.height = map.rows * cell;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const random = seededRandom(`pintar:${map.seed}`);
  const { cols, rows, tiles } = map;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? TILE.rock : tiles[y * cols + x]);
  const cave = map.kind === "cave";
  const forest = map.kind === "forest";
  const touchesOpen = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy += 1)
      for (let dx = -1; dx <= 1; dx += 1) if (!isSolid(at(x + dx, y + dy))) return true;
    return false;
  };

  // Fondo y casillas.
  ctx.fillStyle = forest ? "#22381f" : PALETTE[TILE.rock];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const tile = at(x, y);
      if (tile === TILE.rock) {
        // La roca que toca el suelo se dibuja como muro (bloques de piedra); la demás queda en sombra.
        if (forest || !touchesOpen(x, y)) continue;
        ctx.fillStyle = shade(cave ? "#2a2520" : "#243033", (random() - 0.5) * 0.06);
        ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.fillStyle = cave ? "rgb(255 240 220 / 0.05)" : "rgb(160 200 200 / 0.06)";
        for (let i = 0; i < 2; i += 1) {
          const w = cell * (0.35 + random() * 0.3);
          const h = cell * (0.2 + random() * 0.2);
          ctx.fillRect(x * cell + random() * (cell - w), y * cell + random() * (cell - h), w, h);
        }
        continue;
      }
      const base = cave && (tile === TILE.floor || tile === TILE.rubble) ? "#453f37" : PALETTE[tile];
      const variance = tile === TILE.grass || tile === TILE.bush || tile === TILE.path ? 0.025 : 0.08;
      ctx.fillStyle = shade(base, (random() - 0.5) * variance);
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }

  // Textura: losas en la mazmorra, manchas en la cueva, pasto en el bosque.
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const tile = at(x, y);
      const px = x * cell;
      const py = y * cell;
      if (map.kind === "dungeon" && (tile === TILE.floor || tile === TILE.rubble)) {
        ctx.strokeStyle = "rgb(0 0 0 / 0.28)";
        ctx.lineWidth = Math.max(1, cell / 40);
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        if (random() < 0.18) {
          ctx.beginPath();
          ctx.moveTo(px + cell * random(), py + cell * random());
          ctx.lineTo(px + cell * random(), py + cell * random());
          ctx.stroke(); // grieta
        }
      }
      if ((cave && tile === TILE.floor) || (forest && (tile === TILE.grass || tile === TILE.bush))) {
        for (let i = 0; i < 3; i += 1) {
          ctx.fillStyle = forest ? "rgb(120 170 100 / 0.1)" : "rgb(0 0 0 / 0.12)";
          blob(ctx, px + cell * random(), py + cell * random(), cell * (0.08 + random() * 0.12));
        }
      }
      if (tile === TILE.path) {
        ctx.fillStyle = "rgb(0 0 0 / 0.15)";
        for (let i = 0; i < 3; i += 1) blob(ctx, px + cell * random(), py + cell * random(), cell * 0.06);
      }
      if (tile === TILE.water) {
        ctx.strokeStyle = "rgb(111 227 210 / 0.35)";
        ctx.lineWidth = Math.max(1, cell / 30);
        ctx.beginPath();
        const wy = py + cell * (0.3 + random() * 0.4);
        ctx.moveTo(px + cell * 0.15, wy);
        ctx.quadraticCurveTo(px + cell * 0.5, wy - cell * 0.12, px + cell * 0.85, wy);
        ctx.stroke();
      }
      if (tile === TILE.rubble) {
        for (let i = 0; i < 4; i += 1) {
          ctx.fillStyle = shade("#7c8587", (random() - 0.5) * 0.3);
          blob(
            ctx,
            px + cell * (0.2 + random() * 0.6),
            py + cell * (0.2 + random() * 0.6),
            cell * (0.07 + random() * 0.08),
          );
        }
      }
      if (tile === TILE.bush) {
        for (let i = 0; i < 3; i += 1) {
          ctx.fillStyle = shade("#4f7a3f", (random() - 0.5) * 0.2);
          blob(ctx, px + cell * (0.25 + random() * 0.5), py + cell * (0.25 + random() * 0.5), cell * 0.2);
        }
      }
    }
  }

  // Bordes de la roca: sombra hacia el suelo y un filo claro (como el cristal de la app).
  if (!forest) {
    ctx.lineCap = "round";
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        if (isSolid(at(x, y))) continue;
        const px = x * cell;
        const py = y * cell;
        const sides: [boolean, number, number, number, number][] = [
          [isSolid(at(x, y - 1)), px, py, px + cell, py],
          [isSolid(at(x, y + 1)), px, py + cell, px + cell, py + cell],
          [isSolid(at(x - 1, y)), px, py, px, py + cell],
          [isSolid(at(x + 1, y)), px + cell, py, px + cell, py + cell],
        ];
        for (const [wall, x1, y1, x2, y2] of sides) {
          if (!wall) continue;
          ctx.strokeStyle = "rgb(0 0 0 / 0.55)";
          ctx.lineWidth = cell / 5;
          line(ctx, x1, y1, x2, y2);
          ctx.strokeStyle = cave ? "rgb(200 180 150 / 0.35)" : "rgb(111 227 210 / 0.4)";
          ctx.lineWidth = Math.max(1.5, cell / 22);
          line(ctx, x1, y1, x2, y2);
        }
      }
    }
  }

  // Árboles: copas redondas con luz arriba a la izquierda.
  if (forest) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        if (at(x, y) !== TILE.tree) continue;
        const cx = (x + 0.5) * cell;
        const cy = (y + 0.5) * cell;
        const r = cell * (0.5 + random() * 0.2);
        ctx.fillStyle = "rgb(0 0 0 / 0.35)";
        blob(ctx, cx + r * 0.15, cy + r * 0.2, r);
        ctx.fillStyle = shade("#2d5a2c", (random() - 0.5) * 0.2);
        blob(ctx, cx, cy, r);
        ctx.fillStyle = "rgb(160 210 120 / 0.18)";
        blob(ctx, cx - r * 0.3, cy - r * 0.3, r * 0.45);
      }
    }
  }
  return canvas;
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Aclara (+) u oscurece (−) un color "#rrggbb".
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + 255 * amount)));
  return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`;
}

// El lienzo como archivo WebP para subirlo igual que un mapa descargado.
export function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], `${name}.webp`, { type: "image/webp" }))
          : reject(new Error("No se pudo dibujar el mapa.")),
      "image/webp",
      0.9,
    );
  });
}
