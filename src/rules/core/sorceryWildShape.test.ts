import { describe, expect, it } from "vitest";
import { SRD_MONSTERS } from "../../content/srd/monsters";
import { chosenMetamagic, metamagicCost, metamagicCount, metamagicOptions } from "./sorcery";
import { canWildShapeInto, damageWildShape, wildShapeLimits } from "./wildShape";

const make = (edition: "2014" | "2024", classId: string, level: number) => ({
  edition,
  classes: [
    {
      name: classId,
      classId,
      level,
      subclass: "",
      hitDie: 8 as const,
      casterType: "none" as const,
      spellAbility: null,
    },
  ],
});

describe("metamagia", () => {
  it("cuántas opciones conoce por edición y nivel", () => {
    expect(metamagicCount(make("2014", "sorcerer", 2))).toBe(0);
    expect(metamagicCount(make("2014", "sorcerer", 3))).toBe(2);
    expect(metamagicCount(make("2014", "sorcerer", 17))).toBe(4);
    expect(metamagicCount(make("2024", "sorcerer", 2))).toBe(2);
    expect(metamagicCount(make("2024", "sorcerer", 10))).toBe(4);
    expect(metamagicCount(make("2024", "sorcerer", 17))).toBe(6);
  });

  it("costos según la edición (intensificado y gemelo)", () => {
    const find = (edition: "2014" | "2024", id: string) =>
      metamagicOptions(edition).find((option) => option.id === id)!;
    expect(metamagicCost(find("2014", "heightened"), 1)).toBe(3);
    expect(metamagicCost(find("2024", "heightened"), 1)).toBe(2);
    expect(metamagicCost(find("2014", "twinned"), 0)).toBe(1);
    expect(metamagicCost(find("2014", "twinned"), 4)).toBe(4);
    expect(metamagicCost(find("2024", "twinned"), 4)).toBe(1);
    expect(metamagicOptions("2014")).toHaveLength(8);
    expect(metamagicOptions("2024")).toHaveLength(10);
    expect(chosenMetamagic({ "sorcerer:metamagic": "quickened,subtle" })).toEqual(["quickened", "subtle"]);
  });
});

describe("forma salvaje", () => {
  it("límites por nivel y edición", () => {
    expect(wildShapeLimits(make("2014", "druid", 1))).toBeNull();
    expect(wildShapeLimits(make("2014", "druid", 2))).toEqual({ maxCr: 0.25, fly: false, swim: false });
    expect(wildShapeLimits(make("2024", "druid", 2))).toEqual({ maxCr: 0.25, fly: false, swim: true });
    expect(wildShapeLimits(make("2014", "druid", 4))).toEqual({ maxCr: 0.5, fly: false, swim: true });
    expect(wildShapeLimits(make("2014", "druid", 8))).toEqual({ maxCr: 1, fly: true, swim: true });
  });

  it("solo bestias de su edición dentro del límite", () => {
    const limits = wildShapeLimits(make("2014", "druid", 2))!;
    const allowed = SRD_MONSTERS.filter((monster) => canWildShapeInto(monster, "2014", limits));
    expect(allowed.length).toBeGreaterThan(5);
    expect(allowed.every((monster) => monster.type === "Bestia" && monster.crValue <= 0.25)).toBe(true);
    expect(allowed.some((monster) => /volar|nadar/i.test(monster.speed))).toBe(false);
    expect(SRD_MONSTERS.filter((monster) => canWildShapeInto(monster, "2024", limits)).length).toBeGreaterThan(0);
  });

  it("2014: el daño que sobra a la bestia pasa a tus PG", () => {
    expect(damageWildShape({ hp: 10 }, 4)).toEqual({ formHp: 6, overflow: 0, reverted: false });
    expect(damageWildShape({ hp: 10 }, 13)).toEqual({ formHp: 0, overflow: 3, reverted: true });
  });
});
