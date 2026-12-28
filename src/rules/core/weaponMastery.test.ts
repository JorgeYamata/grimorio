import { describe, expect, it } from "vitest";
import { createWeaponItem } from "../../models/inventory";
import { findWeapon } from "../../content/srd/weapons";
import { chosenMasteries, masteryCount, masteryDetail, weaponMasteryOf } from "./weaponMastery";

const classes = (...list: [string, number][]) => list.map(([classId, level]) => ({ classId, level }) as never);

describe("maestría con armas", () => {
  it("cuenta las armas dominadas según la clase (la mayor en multiclase)", () => {
    expect(masteryCount({ edition: "2024", classes: classes(["barbarian", 15], ["fighter", 3]) })).toBe(4);
    expect(masteryCount({ edition: "2024", classes: classes(["fighter", 16]) })).toBe(6);
    expect(masteryCount({ edition: "2024", classes: classes(["rogue", 5]) })).toBe(2);
    expect(masteryCount({ edition: "2024", classes: classes(["wizard", 5]) })).toBe(0);
    expect(masteryCount({ edition: "2014", classes: classes(["fighter", 16]) })).toBe(0);
  });

  it("las armas del catálogo 2024 traen su maestría; las viejas la toman por el nombre", () => {
    const halberd = createWeaponItem(findWeapon("2024", "srd521:halberd")!, true);
    expect(halberd.weapon?.mastery).toBe("cleave");
    expect(findWeapon("2014", "srd51:halberd")?.mastery).toBeNull();
    expect(weaponMasteryOf("2024", { name: "Alabarda", weapon: { mastery: null } })).toBe("cleave");
    expect(weaponMasteryOf("2014", { name: "Alabarda", weapon: { mastery: null } })).toBeNull();
  });

  it("cuenta armas distintas por nombre", () => {
    const item = (name: string, masteryChosen: boolean) => ({ name, weapon: { masteryChosen } }) as never;
    expect(chosenMasteries([item("Alabarda", true), item("alabarda", true), item("Daga", false)])).toEqual([
      "alabarda",
    ]);
  });

  it("calcula los números: Derribar CD, Rozar y Hender", () => {
    const base = {
      abilityMod: 5,
      proficiencyBonus: 6,
      dice: "1d10",
      damageType: "slashing" as const,
      abilityShort: "FUE",
    };
    expect(masteryDetail("topple", base).text).toContain("CD 19");
    expect(masteryDetail("graze", base).flat).toBe(5);
    expect(masteryDetail("cleave", base).roll?.formula).toBe("1d10");
    expect(masteryDetail("cleave", { ...base, abilityMod: -1 }).roll?.formula).toBe("1d10-1");
  });
});
