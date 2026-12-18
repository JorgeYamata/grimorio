import { describe, expect, it } from "vitest";
import {
  applyHpChange,
  defeatedSummary,
  splitXp,
  nextTurn,
  previousTurn,
  sortInitiative,
  type InitiativeEntry,
} from "./initiative";

const entry = (id: string, initiative: number, bonus = 0, created_at = "2026-01-01T00:00:00Z"): InitiativeEntry => ({
  id,
  table_id: "t",
  user_id: null,
  name: id,
  initiative,
  bonus,
  monster_id: null,
  conditions: [],
  created_at,
});

describe("orden de iniciativa", () => {
  it("ordena de mayor a menor y desempata por bonificador", () => {
    const sorted = sortInitiative([entry("a", 12), entry("b", 18), entry("c", 12, 3), entry("d", 5)]);
    expect(sorted.map((e) => e.id)).toEqual(["b", "c", "a", "d"]);
  });

  it("en empate total va primero quien tiró antes", () => {
    const sorted = sortInitiative([entry("tarde", 10, 1, "2026-01-01T00:00:05Z"), entry("pronto", 10, 1)]);
    expect(sorted[0].id).toBe("pronto");
  });

  it("avanza el turno y cambia de ronda al final", () => {
    const sorted = sortInitiative([entry("a", 20), entry("b", 10), entry("c", 5)]);
    expect(nextTurn(sorted, null, 0)).toEqual({ turn: "a", round: 1 });
    expect(nextTurn(sorted, "a", 1)).toEqual({ turn: "b", round: 1 });
    expect(nextTurn(sorted, "c", 1)).toEqual({ turn: "a", round: 2 });
  });

  it("si quitaron al que tenía el turno, empieza desde arriba", () => {
    const sorted = sortInitiative([entry("a", 20), entry("b", 10)]);
    expect(nextTurn(sorted, "borrado", 3)).toEqual({ turn: "a", round: 3 });
  });

  it("puede regresar un turno", () => {
    const sorted = sortInitiative([entry("a", 20), entry("b", 10)]);
    expect(previousTurn(sorted, "b", 2)).toEqual({ turn: "a", round: 2 });
    expect(previousTurn(sorted, "a", 2)).toEqual({ turn: "b", round: 1 });
    expect(previousTurn(sorted, "a", 1)).toEqual({ turn: "a", round: 1 });
  });
});

describe("PG de los enemigos", () => {
  it("resta daño y suma curación sin salirse de los límites", () => {
    expect(applyHpChange({ current: 7, max: 7 }, 5)).toEqual({ current: 2, max: 7 });
    expect(applyHpChange({ current: 2, max: 7 }, 10)).toEqual({ current: 0, max: 7 });
    expect(applyHpChange({ current: 2, max: 7 }, -20)).toEqual({ current: 7, max: 7 });
  });
});

describe("XP del combate", () => {
  it("reparte en partes iguales", () => {
    expect(splitXp(1100, 4)).toBe(275);
    expect(splitXp(100, 3)).toBe(33);
    expect(splitXp(100, 0)).toBe(0);
  });

  it("resume a los derrotados", () => {
    expect(defeatedSummary(["Goblin 1", "Goblin 2", "Lobo"])).toBe("Goblin ×2, Lobo");
  });
});
