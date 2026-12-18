import { describe, expect, it } from "vitest";
import { damageText } from "./damageFeed";

describe("aviso de daño", () => {
  it("dice quién, cuánto, de qué tipo y con qué", () => {
    expect(damageText({ source: "Goblin 1", amount: 5, damage_type: "cortante", label: "Cimitarra" })).toBe(
      "Goblin 1 te hizo 5 de daño cortante (Cimitarra)",
    );
    expect(damageText({ source: "El DM", amount: 3, damage_type: null, label: "" })).toBe("El DM te hizo 3 de daño");
  });
});
