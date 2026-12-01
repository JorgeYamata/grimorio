import { describe, expect, it } from "vitest";
import { findFeat } from "../content/characterOptions";
import { addAbilityBonus, featFromDefinition, removeFeat, replaceBonusesFromSource } from "./traits";

describe("dotes", () => {
  it("copia una dote del catálogo con su fuente y sus efectos", () => {
    const alert = findFeat("srd521:alert");
    expect(alert).toBeDefined();
    const feat = featFromDefinition(alert!, "Trasfondo: Criminal", "f1");

    expect(feat).toMatchObject({ id: "f1", featId: "srd521:alert", name: "Alerta", source: "Trasfondo: Criminal" });
    expect(feat.effects[0]).toMatchObject({ target: "initiative", addProficiency: true });
    expect(removeFeat([feat], "f1")).toEqual([]);
  });
});

describe("aumentos de característica", () => {
  it("reemplaza solo los aumentos de una fuente", () => {
    let bonuses = addAbilityBonus([], "str", 2, "Raza: Semiorco", "a");
    bonuses = addAbilityBonus(bonuses, "con", 1, "Raza: Semiorco", "b");
    bonuses = addAbilityBonus(bonuses, "dex", 2, "Nivel 4 (Pícaro)", "c");

    let counter = 0;
    const result = replaceBonusesFromSource(bonuses, "Raza: Semiorco", [{ ability: "cha", value: 2 }], () => `n${++counter}`);

    expect(result).toEqual([
      { id: "c", ability: "dex", value: 2, source: "Nivel 4 (Pícaro)" },
      { id: "n1", ability: "cha", value: 2, source: "Raza: Semiorco" },
    ]);
  });
});
