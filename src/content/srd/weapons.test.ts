import { describe, expect, it } from "vitest";
import { parseFormula } from "../../rules/dice";
import { createWeaponItem } from "../../models/inventory";
import { findWeapon, weaponsFor } from "./weapons";

describe("catálogo de armas", () => {
  it("cada edición tiene ids únicos y daños válidos", () => {
    for (const edition of ["2014", "2024"] as const) {
      const weapons = weaponsFor(edition);
      expect(new Set(weapons.map((weapon) => weapon.id)).size).toBe(weapons.length);
      for (const weapon of weapons) {
        expect(() => parseFormula(weapon.damage)).not.toThrow();
        if (weapon.versatile) expect(() => parseFormula(weapon.versatile!)).not.toThrow();
      }
    }
  });

  it("aplica los cambios de 2024 (el tridente pega más fuerte)", () => {
    expect(findWeapon("2014", "srd51:trident")?.damage).toBe("1d6");
    expect(findWeapon("2024", "srd521:trident")?.damage).toBe("1d8");
  });

  it("un arma del catálogo llega al inventario con sus datos", () => {
    const item = createWeaponItem(findWeapon("2014", "srd51:longsword")!, false);
    expect(item).toMatchObject({ name: "Espada larga", category: "weapon", weight: 3, value: 15 });
    expect(item.weapon).toMatchObject({ damage: "1d8", versatile: "1d10", martial: true, proficient: false });
  });
});
