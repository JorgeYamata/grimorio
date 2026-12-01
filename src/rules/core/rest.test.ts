import { describe, expect, it } from "vitest";
import { defaultCombat, defaultSpellcasting } from "../../models/character";
import { longRestChanges } from "./rest";

describe("longRestChanges", () => {
  it("recupera PG y espacios de conjuro a la vez", () => {
    const result = longRestChanges({
      combat: { ...defaultCombat(), hpMax: 20, hpCurrent: 5 },
      spellcasting: { ...defaultSpellcasting(), slotsUsed: [3, 0, 0, 0, 0, 0, 0, 0, 0] },
    });

    expect(result.combat.hpCurrent).toBe(20);
    expect(result.spellcasting.slotsUsed[0]).toBe(0);
  });
});