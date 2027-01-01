import { describe, expect, it } from "vitest";
import { defaultCombat, type Character } from "../../models/character";
import { applyDamage, applyHealing, deathState, longRest, rollDeathSave, setHpMax } from "./hitPoints";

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
describe("salvaciones contra la muerte", () => {
  it("un crítico a 0 PG son dos fallos y quita lo estable", () => {
    const result = applyDamage(combat({ hpCurrent: 0, deathSaves: { successes: 3, failures: 0 } }), 4, {
      critical: true,
    });
    expect(result.deathSaves).toEqual({ successes: 0, failures: 2 });
  });

  it("daño masivo mata al instante", () => {
    expect(applyDamage(combat({ hpCurrent: 5 }), 25).deathSaves.failures).toBe(3); // sobran 20 = PG máximos
    expect(applyDamage(combat({ hpCurrent: 5 }), 24).deathSaves.failures).toBe(0);
    expect(applyDamage(combat({ hpCurrent: 0 }), 20).deathSaves.failures).toBe(3);
  });

  it("tira: 10 o más éxito, 1 natural dos fallos, 20 natural despierta con 1 PG", () => {
    const down = combat({ hpCurrent: 0 });
    expect(rollDeathSave(down, 10, 10)).toMatchObject({ outcome: "success", combat: { deathSaves: { successes: 1 } } });
    expect(rollDeathSave(down, 9, 9).combat.deathSaves.failures).toBe(1);
    expect(rollDeathSave(down, 1, 1).combat.deathSaves.failures).toBe(2);
    const revived = rollDeathSave(combat({ hpCurrent: 0, deathSaves: { successes: 1, failures: 2 } }), 20, 20);
    expect(revived.outcome).toBe("revive");
    expect(revived.combat.hpCurrent).toBe(1);
    expect(revived.combat.deathSaves).toEqual({ successes: 0, failures: 0 });
  });

  it("dice el estado", () => {
    expect(deathState(combat())).toBe("alive");
    expect(deathState(combat({ hpCurrent: 0 }))).toBe("dying");
    expect(deathState(combat({ hpCurrent: 0, deathSaves: { successes: 3, failures: 1 } }))).toBe("stable");
    expect(deathState(combat({ hpCurrent: 0, deathSaves: { successes: 1, failures: 3 } }))).toBe("dead");
  });
});
