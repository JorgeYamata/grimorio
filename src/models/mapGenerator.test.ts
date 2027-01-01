import { describe, expect, it } from "vitest";
import { cellPixels, difficultOf, generateMap, isSolid, seededRandom, TILE, wallsOf } from "./mapGenerator";

describe("generador de mapas", () => {
  it("la misma semilla da el mismo mapa", () => {
    const a = generateMap("dungeon", 30, 20, "lobo-plata-427");
    const b = generateMap("dungeon", 30, 20, "lobo-plata-427");
    const c = generateMap("dungeon", 30, 20, "otra");
    expect(a.tiles).toEqual(b.tiles);
    expect(a.tiles).not.toEqual(c.tiles);
    expect(seededRandom("x")()).toBe(seededRandom("x")());
  });

  it("cada tipo deja suficiente suelo para jugar", () => {
    for (const kind of ["dungeon", "cave", "forest"] as const) {
      const map = generateMap(kind, 30, 20, "prueba");
      const open = map.tiles.filter((tile) => !isSolid(tile)).length;
      expect(open).toBeGreaterThan(30 * 20 * 0.15);
    }
  });

  it("la cueva queda conectada (todo el suelo se alcanza)", () => {
    const map = generateMap("cave", 30, 20, "eco");
    const start = map.tiles.findIndex((tile) => !isSolid(tile));
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const index = stack.pop()!;
      const x = index % map.cols;
      for (const n of [x > 0 ? index - 1 : -1, x < map.cols - 1 ? index + 1 : -1, index - map.cols, index + map.cols]) {
        if (n >= 0 && n < map.tiles.length && !seen.has(n) && !isSolid(map.tiles[n])) {
          seen.add(n);
          stack.push(n);
        }
      }
    }
    expect(seen.size).toBe(map.tiles.filter((tile) => !isSolid(tile)).length);
  });

  it("paredes en los bordes entre suelo y roca, unidas en tramos", () => {
    const tiles = [TILE.rock, TILE.rock, TILE.rock, TILE.rock, TILE.floor, TILE.rock, TILE.rock, TILE.rock, TILE.rock];
    const walls = wallsOf({ kind: "dungeon", seed: "", cols: 3, rows: 3, tiles });
    expect(walls).toHaveLength(4); // una casilla de suelo: 4 lados
    const room = wallsOf({ kind: "dungeon", seed: "", cols: 2, rows: 1, tiles: [TILE.floor, TILE.floor] });
    expect(room).toContainEqual({ x1: 0, y1: 0, x2: 2, y2: 0 }); // el borde de arriba en un solo tramo
  });

  it("terreno difícil y tamaño de cuadro", () => {
    const map = { kind: "forest" as const, seed: "", cols: 2, rows: 1, tiles: [TILE.water, TILE.grass] };
    expect(difficultOf(map)).toEqual(["0,0"]);
    expect(cellPixels(40, 28, 2048)).toBe(51);
    expect(cellPixels(20, 14, 3072)).toBe(80);
  });
});
