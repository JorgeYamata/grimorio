import { describe, expect, it } from "vitest";
import {
  crossesWall,
  distanceToWall,
  nearestCorner,
  simplifyStroke,
  allCells,
  cellsInRect,
  footprint,
  isInFog,
  moveCost,
  paintCells,
  readUsedCells,
  sizeCells,
  cellAt,
  cellsAfterStanding,
  cellDistance,
  movementCells,
  turnMoveKey,
  clampToMap,
  defaultTokenColor,
  ENEMY_COLOR,
  fitScale,
  freeSpotNear,
  gridToImage,
  imageToGrid,
  nextTokenLabel,
  playerColor,
  PLAYER_COLORS,
  snapToGrid,
  tokenInitials,
  zoomAround,
} from "./battleMap";
import { canUse, limitsFor, PLAN_LIMITS } from "./plan";

const grid = { grid_size: 50, grid_offset_x: 10, grid_offset_y: 20 };

describe("cuadrícula del mapa", () => {
  it("convierte píxeles de la imagen a cuadros y de regreso", () => {
    expect(imageToGrid({ x: 110, y: 120 }, grid)).toEqual({ x: 2, y: 2 });
    expect(gridToImage({ x: 2, y: 2 }, grid)).toEqual({ x: 110, y: 120 });
  });

  it("acomoda una ficha mediana al cuadro donde se soltó", () => {
    // centro en (3.4, 1.6) → cuadro (3, 1)
    expect(snapToGrid({ x: 3.4, y: 1.6 }, 1)).toEqual({ x: 3, y: 1 });
  });

  it("acomoda una ficha grande usando su centro", () => {
    // una Grande (2×2) soltada con el centro en (5, 5) ocupa los cuadros 4-5
    expect(snapToGrid({ x: 5, y: 5 }, 2)).toEqual({ x: 4, y: 4 });
  });

  it("acomoda las diminutas a medio cuadro", () => {
    expect(snapToGrid({ x: 1.3, y: 1.8 }, 0.5)).toEqual({ x: 1, y: 1.5 });
  });

  it("el cuadro tocado es donde se pone una ficha nueva", () => {
    expect(cellAt({ x: 2.9, y: 0.1 })).toEqual({ x: 2, y: 0 });
  });

  it("no deja una ficha fuera del mapa", () => {
    const map = { width: 500, height: 300, grid_size: 50, grid_offset_x: 0, grid_offset_y: 0 };
    expect(clampToMap({ x: -3, y: 99 }, 1, map)).toEqual({ x: 0, y: 5 });
    expect(clampToMap({ x: 20, y: 2 }, 2, map)).toEqual({ x: 8, y: 2 });
  });
});

describe("vista del mapa", () => {
  it("calcula la escala para que todo el mapa quepa", () => {
    expect(fitScale({ width: 400, height: 300 }, { width: 2000, height: 1000 })).toBe(0.2);
  });

  it("acerca sin mover el punto bajo el dedo", () => {
    const next = zoomAround({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 50 });
    expect(next).toEqual({ scale: 2, x: -100, y: -50 });
  });

  it("no acerca más allá del límite", () => {
    expect(zoomAround({ scale: 1, x: 0, y: 0 }, 100, { x: 0, y: 0 }).scale).toBe(6);
  });
});

describe("fichas", () => {
  it("saca iniciales legibles", () => {
    expect(tokenInitials("Ullr")).toBe("Ul");
    expect(tokenInitials("Goblin 2")).toBe("G2");
    expect(tokenInitials("gran dragón rojo")).toBe("GD");
    expect(tokenInitials("   ")).toBe("?");
  });

  it("da a cada jugador siempre el mismo color", () => {
    expect(playerColor("abc")).toBe(playerColor("abc"));
    expect(PLAYER_COLORS).toContain(playerColor("otro-usuario"));
    expect(defaultTokenColor("enemy", null)).toBe(ENEMY_COLOR);
  });

  it("numera los enemigos repetidos", () => {
    const tokens = [{ label: "Goblin" }, { label: "Goblin 2" }];
    expect(nextTokenLabel("Goblin", tokens)).toBe("Goblin 3");
    expect(nextTokenLabel("Orco", tokens)).toBe("Orco");
  });

  it("busca un lugar libre junto al centro", () => {
    expect(freeSpotNear({ x: 5, y: 5 }, [])).toEqual({ x: 5, y: 5 });
    const spot = freeSpotNear({ x: 5, y: 5 }, [{ x: 5, y: 5 }]);
    expect(spot).not.toEqual({ x: 5, y: 5 });
    expect(Math.max(Math.abs(spot.x - 5), Math.abs(spot.y - 5))).toBe(1);
  });
});

describe("plan gratis y Pro", () => {
  it("el plan Pro permite más mapas", () => {
    expect(PLAN_LIMITS.pro.mapsPerTable).toBeGreaterThan(PLAN_LIMITS.free.mapsPerTable);
    expect(limitsFor("free").mapsPerTable).toBe(5);
    expect(canUse("mapAnimated", "free")).toBe(false);
    expect(canUse("mapAnimated", "pro")).toBe(true);
  });
});

describe("movimiento en combate", () => {
  it("cuenta las diagonales como un cuadro", () => {
    expect(cellDistance({ x: 2, y: 2 }, { x: 5, y: 4 })).toBe(3);
    expect(cellDistance({ x: 2, y: 2 }, { x: 2, y: 2 })).toBe(0);
    expect(cellDistance({ x: 0, y: 0 }, { x: -2, y: 6 })).toBe(6);
  });

  it("convierte la velocidad en cuadros y la dobla al correr", () => {
    expect(movementCells(30, false)).toBe(6);
    expect(movementCells(30, true)).toBe(12);
    expect(movementCells(25, false)).toBe(5);
    expect(movementCells(35, false)).toBe(7);
    expect(movementCells(0, true)).toBe(0);
  });

  it("arma una clave distinta para cada turno y ronda", () => {
    expect(turnMoveKey("m", 2, "t")).not.toBe(turnMoveKey("m", 3, "t"));
  });
});

describe("levantarse", () => {
  it("cuesta la mitad de la velocidad", () => {
    expect(cellsAfterStanding(movementCells(30, false), 30)).toBe(3);
    expect(cellsAfterStanding(movementCells(30, true), 30)).toBe(9);
    expect(cellsAfterStanding(movementCells(25, false), 25)).toBe(3);
  });
});

describe("niebla y terreno", () => {
  it("cuadros de un rectángulo y de una ficha", () => {
    expect(cellsInRect({ x: 2, y: 3 }, { x: 1, y: 4 })).toEqual(["1,3", "2,3", "1,4", "2,4"]);
    expect(footprint({ x: 5, y: 5 }, 2)).toEqual(["5,5", "6,5", "5,6", "6,6"]);
    expect(footprint({ x: 5.5, y: 5 }, 0.5)).toEqual(["5,5"]);
  });

  it("todos los cuadros del mapa", () => {
    const cells = allCells({ width: 300, height: 200, grid_size: 100, grid_offset_x: 0, grid_offset_y: 0 });
    expect(cells).toHaveLength(6);
  });

  it("pintar y borrar sin repetidos", () => {
    expect(paintCells(["1,1"], ["1,1", "2,2"], true).sort()).toEqual(["1,1", "2,2"]);
    expect(paintCells(["1,1", "2,2"], ["1,1"], false)).toEqual(["2,2"]);
  });

  it("una ficha en la niebla no se ve hasta revelar uno de sus cuadros", () => {
    expect(isInFog({ x: 3, y: 3 }, 1, new Set(["1,1"]))).toBe(true);
    expect(isInFog({ x: 3, y: 3 }, 2, new Set(["4,4"]))).toBe(false);
  });

  it("el terreno difícil cuesta el doble", () => {
    const rough = new Set(["2,0", "3,0"]);
    expect(moveCost({ x: 0, y: 0 }, { x: 4, y: 0 }, 1, new Set())).toBe(4);
    expect(moveCost({ x: 0, y: 0 }, { x: 4, y: 0 }, 1, rough)).toBe(6);
    expect(moveCost({ x: 0, y: 0 }, { x: 3, y: 3 }, 1, new Set())).toBe(3); // diagonal = 1 por cuadro
  });

  it("lee lo que lleva avanzado", () => {
    expect(readUsedCells(null)).toBe(0);
    expect(readUsedCells("4")).toBe(4);
    expect(sizeCells("Grande")).toBe(2);
    expect(sizeCells("Mediano")).toBe(1);
  });
});

describe("dibujos y paredes", () => {
  it("un trazo quita puntos repetidos y redondea", () => {
    expect(
      simplifyStroke([
        { x: 1, y: 1 },
        { x: 1.01, y: 1 },
        { x: 1.5, y: 1.333 },
      ]),
    ).toEqual([1, 1, 1.5, 1.33]);
  });

  it("las paredes bloquean el camino recto", () => {
    const wall = { x1: 3, y1: 0, x2: 3, y2: 5 };
    expect(crossesWall({ x: 1.5, y: 2.5 }, { x: 5.5, y: 2.5 }, [wall])).toBe(true);
    expect(crossesWall({ x: 1.5, y: 2.5 }, { x: 2.5, y: 4.5 }, [wall])).toBe(false);
    expect(crossesWall({ x: 1.5, y: 6.5 }, { x: 5.5, y: 6.5 }, [wall])).toBe(false); // pasa por abajo
  });

  it("esquina más cercana y distancia a una pared", () => {
    expect(nearestCorner({ x: 2.4, y: 3.6 })).toEqual({ x: 2, y: 4 });
    expect(distanceToWall({ x: 3.2, y: 2 }, { x1: 3, y1: 0, x2: 3, y2: 5 })).toBeCloseTo(0.2);
  });
});
