import { describe, expect, it } from "vitest";
import { hpBonus, hpBonusParts, withConHitPoints, withHpBonus } from "./hitPointBonus";
import { setCustomSubclasses } from "../../content/customContent";

setCustomSubclasses([]); // como si la app ya hubiera cargado las subclases del jugador

const feat = (target: "hp" | "hpPerLevel" | "ac", value: number, addProficiency = false) => ({
  id: target,
  featId: null,
  name: target === "hp" ? "Bendición" : "Duro",
  category: "general" as const,
  source: "",
  description: "",
  effects: [{ target, value, addProficiency, condition: "always" as const }],
  sheetEffects: [],
});
const classes = [{ level: 3 }, { level: 2 }] as never;

describe("PG extra", () => {
  it("suma PG fijos, PG por nivel de personaje y Dureza enana", () => {
    const character = {
      feats: [feat("hpPerLevel", 2), feat("hp", 5), feat("ac", 1)],
      classes,
      speciesId: "srd51:hill-dwarf",
    };
    expect(hpBonusParts(character)).toEqual([
      { source: "Duro", amount: 10 },
      { source: "Bendición", amount: 5 },
      { source: "Dureza enana", amount: 5 },
    ]);
    expect(hpBonus({ feats: [feat("hp", 0, true)], classes, speciesId: null }, 3)).toBe(3);
  });

  it("ajusta solo la diferencia con lo ya sumado", () => {
    const base = {
      feats: [feat("hpPerLevel", 2)],
      classes,
      speciesId: null,
      combat: { hpMax: 40, hpCurrent: 30 } as never,
      hpBonusApplied: 4,
    };
    const result = withHpBonus(base);
    expect(result.combat).toMatchObject({ hpMax: 46, hpCurrent: 36 });
    expect(result.hpBonusApplied).toBe(10);
    expect(withHpBonus(result)).toBe(result);
  });
});

describe("PG por la Constitución", () => {
  const scores = { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10 };
  const sheet = (hpConModApplied: number | null, bonus = 0) => ({
    abilityScores: scores,
    abilityBonuses: bonus ? [{ id: "b", ability: "con" as const, value: bonus, source: "Trasfondo: Soldado" }] : [],
    classes,
    combat: { hpMax: 40, hpCurrent: 35 } as never,
    hpConModApplied,
  });

  it("al subir el modificador de CON suma la diferencia por cada nivel", () => {
    const result = withConHitPoints(sheet(2, 2)); // CON 14 → 16: +1 × 5 niveles
    expect(result.combat).toMatchObject({ hpMax: 45, hpCurrent: 40 });
    expect(result.hpConModApplied).toBe(3);
    expect(withConHitPoints(result)).toBe(result);
  });

  it("al bajar solo recorta los PG actuales al nuevo máximo", () => {
    const result = withConHitPoints({ ...sheet(3), combat: { hpMax: 45, hpCurrent: 44 } as never });
    expect(result.combat).toMatchObject({ hpMax: 40, hpCurrent: 40 });
  });

  it("en personajes de antes solo anota el modificador, sin tocar los PG", () => {
    const result = withConHitPoints(sheet(null, 2));
    expect(result.combat).toMatchObject({ hpMax: 40, hpCurrent: 35 });
    expect(result.hpConModApplied).toBe(3);
  });

  it("un +1 que no cambia el modificador no cambia los PG", () => {
    const result = withConHitPoints(sheet(2, 1)); // CON 15: sigue en +2
    expect(result.combat).toMatchObject({ hpMax: 40, hpCurrent: 35 });
  });
});
