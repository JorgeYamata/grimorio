import { describe, expect, it } from "vitest";
import { CURRENT_SCHEMA_VERSION, defaultCharacterData, type Character } from "../../models/character";
import { setCustomSubclasses } from "../../content/customContent";
import { computeStats } from "../characterStats";
import { rollAdvice } from "./advantage";
import { classSaveProficiencies, halfProficiency, sacredWeaponBonus, turnUndeadExtra } from "./classTraits";
import { finalScores } from "./itemEffects";
import { longRest } from "./hitPoints";

setCustomSubclasses([]);

function make(edition: "2014" | "2024", classes: [string, number, string?][]): Character {
  return {
    ...defaultCharacterData(),
    id: "t",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    edition,
    name: "Prueba",
    classes: classes.map(([classId, level, subclass = ""]) => ({
      name: classId,
      classId,
      level,
      subclass,
      hitDie: 8 as const,
      casterType: "none" as const,
      spellAbility: null,
    })),
    species: "",
    background: "",
    alignment: "",
    abilityScores: { str: 20, dex: 14, con: 22, int: 10, wis: 16, cha: 14 },
    createdAt: "",
    updatedAt: "",
    deletedAt: null,
  };
}

describe("más rasgos de clase", () => {
  it("Polivalente: medio bonificador en habilidades sin competencia y en iniciativa", () => {
    const bard = make("2014", [["bard", 5]]); // competencia +3 → +1
    const stats = computeStats(bard);
    expect(stats.skills.find((skill) => skill.skill === "arcana")?.bonus).toBe(0 + 1);
    expect(stats.initiative).toBe(2 + 1);
    expect(halfProficiency(make("2014", [["fighter", 7, "Campeón"]]), "str", 3)).toBe(2);
    expect(halfProficiency(make("2014", [["fighter", 7, "Campeón"]]), "int", 3)).toBe(0);
  });

  it("Atleta excepcional 2024: ventaja en iniciativa y Atletismo", () => {
    const champion = make("2024", [["fighter", 3, "Campeón"]]);
    expect(rollAdvice(champion, { kind: "initiative" }).mode).toBe("advantage");
    expect(rollAdvice(champion, { kind: "check", ability: "str", skill: "athletics" }).mode).toBe("advantage");
    expect(rollAdvice(champion, { kind: "check", ability: "dex", skill: "stealth" }).mode).toBe("normal");
  });

  it("salvaciones de nivel alto: monje 14 todas, pícaro 15 SAB (y CAR en 2024)", () => {
    expect(classSaveProficiencies(make("2014", [["monk", 14]]))).toHaveLength(6);
    expect(classSaveProficiencies(make("2014", [["rogue", 15]]))).toEqual(["wis"]);
    expect(classSaveProficiencies(make("2024", [["rogue", 15]]))).toEqual(["wis", "cha"]);
    expect(computeStats(make("2014", [["monk", 14]])).saves.every((save) => save.proficient)).toBe(true);
  });

  it("nivel 20: Campeón primigenio con su máximo por edición", () => {
    expect(finalScores(make("2014", [["barbarian", 20]]))).toMatchObject({ str: 24, con: 24 });
    expect(finalScores(make("2024", [["barbarian", 20]]))).toMatchObject({ str: 24, con: 25 });
    expect(finalScores(make("2024", [["monk", 20]]))).toMatchObject({ dex: 18, wis: 20 });
    expect(finalScores(make("2024", [["barbarian", 19]]))).toMatchObject({ str: 20, con: 22 });
  });

  it("Abrasar y Destruir muertos vivientes", () => {
    expect(turnUndeadExtra(make("2024", [["cleric", 5]]), 3)).toEqual({
      dice: "3d8",
      note: "Abrasar muertos vivientes (radiante)",
    });
    expect(turnUndeadExtra(make("2024", [["cleric", 5]]), 0).dice).toBe("1d8");
    expect(turnUndeadExtra(make("2014", [["cleric", 11]]), 3).note).toContain("VD 2 o menos");
    expect(turnUndeadExtra(make("2014", [["cleric", 4]]), 3)).toEqual({ dice: null, note: null });
  });

  it("Arma sagrada suma CAR a los ataques mientras está activa y se apaga al descansar", () => {
    const paladin = make("2024", [["paladin", 3, "Juramento de devoción"]]);
    const active = { ...paladin, combat: { ...paladin.combat, sacredWeapon: true } };
    expect(sacredWeaponBonus(active, 2)).toBe(2);
    expect(sacredWeaponBonus(active, -1)).toBe(1);
    expect(sacredWeaponBonus(paladin, 2)).toBe(0);
    expect(computeStats(active).attackBonus).toBe(2);
    expect(longRest(active.combat).sacredWeapon).toBe(false);
  });
});
