import { describe, expect, it } from "vitest";
import { defaultCombat, type Character } from "../../models/character";
import { applyDamage, applyHealing, longRest, setHpMax } from "./hitPoints";

function combat(overrides: Partial<Character["combat"]> = {}): Character["combat"] {
  return { ...defaultCombat(), hpMax: 20, hpCurrent: 20, ...overrides };
}

describe("applyDamage", () => {
  it("gasta primero los PG temporales", () => {
    const result = applyDamage(combat({ hpTemp: 5 }), 8);
    expect(result.hpTemp).toBe(0);
    expect(result.hpCurrent).toBe(17);
  });

  it("no baja de 0 PG", () => {
    expect(applyDamage(combat({ hpCurrent: 4 }), 10).hpCurrent).toBe(0);
  });

  it("recibir daño a 0 PG cuenta como una tirada de muerte fallida", () => {
    expect(applyDamage(combat({ hpCurrent: 0 }), 3).deathSaves.failures).toBe(1);
  });
});

describe("applyHealing", () => {
  it("no supera los PG máximos", () => {
    expect(applyHealing(combat({ hpCurrent: 15 }), 10).hpCurrent).toBe(20);
  });

  it("curarse desde 0 PG reinicia las tiradas de muerte", () => {
    const result = applyHealing(combat({ hpCurrent: 0, deathSaves: { successes: 2, failures: 1 } }), 5);
    expect(result.hpCurrent).toBe(5);
    expect(result.deathSaves).toEqual({ successes: 0, failures: 0 });
  });
});

describe("setHpMax", () => {
  it("ajusta los PG actuales si los máximos bajan", () => {
    expect(setHpMax(combat(), 12)).toMatchObject({ hpMax: 12, hpCurrent: 12 });
  });
});

describe("longRest", () => {
  it("recupera PG, quita temporales y reduce un nivel de agotamiento", () => {
    const result = longRest(
      combat({ hpCurrent: 3, hpTemp: 4, exhaustion: 2, deathSaves: { successes: 1, failures: 2 } }),
    );
    expect(result).toMatchObject({
      hpCurrent: 20,
      hpTemp: 0,
      exhaustion: 1,
      deathSaves: { successes: 0, failures: 0 },
    });
  });
});