import { describe, expect, it } from "vitest";
import { addToEncounter, expandEncounter, groupMultiplier, rateEncounter } from "./encounter";

describe("dificultad del encuentro", () => {
  it("usa el multiplicador por número de criaturas en 2014", () => {
    expect(groupMultiplier(1)).toBe(1);
    expect(groupMultiplier(2)).toBe(1.5);
    expect(groupMultiplier(4)).toBe(2);
    expect(groupMultiplier(20)).toBe(4);
  });

  it("califica un encuentro 2014", () => {
    // 4 personajes de nivel 3: fácil 300, media 600, difícil 900, mortal 1600.
    // 4 goblins (50 XP) = 200 × 2 = 400 → fácil.
    expect(rateEncounter([3, 3, 3, 3], [50, 50, 50, 50], "2014")?.difficulty).toBe("easy");
    // Un ogro (450) sigue siendo fácil; 700 XP ya es media.
    expect(rateEncounter([3, 3, 3, 3], [450], "2014")?.difficulty).toBe("easy");
    expect(rateEncounter([3, 3, 3, 3], [700], "2014")?.difficulty).toBe("medium");
    expect(rateEncounter([3, 3, 3, 3], [1800], "2014")?.difficulty).toBe("deadly");
  });

  it("califica un encuentro 2024 sin multiplicador", () => {
    // 4 de nivel 5: baja 2000, moderada 3000, alta 4400.
    expect(rateEncounter([5, 5, 5, 5], [1800, 450], "2024")?.difficulty).toBe("medium");
    expect(rateEncounter([5, 5, 5, 5], [5000], "2024")?.difficulty).toBe("deadly");
  });

  it("no califica sin personajes o sin criaturas", () => {
    expect(rateEncounter([], [50], "2014")).toBeNull();
    expect(rateEncounter([1], [], "2014")).toBeNull();
  });
});

describe("borrador de encuentro", () => {
  it("suma criaturas y las expande", () => {
    let monsters = addToEncounter([], "goblin", 3);
    monsters = addToEncounter(monsters, "lobo", 1);
    monsters = addToEncounter(monsters, "goblin", 2);
    expect(monsters).toEqual([
      { monster_id: "goblin", count: 5 },
      { monster_id: "lobo", count: 1 },
    ]);
    expect(expandEncounter(monsters)).toHaveLength(6);
  });
});
