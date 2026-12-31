import { describe, expect, it } from "vitest";
import { describeSaveResults } from "./enemyStats";

describe("describeSaveResults", () => {
  it("dice quién falla, el daño y el estado", () => {
    const text = describeSaveResults(
      [
        { entry_id: "a", name: "Goblin", total: 9, passed: false, damage: null },
        { entry_id: "b", name: "Goblin 2", total: 15, passed: true, damage: null },
      ],
      ["stunned"],
    );
    expect(text).toBe("Goblin falla la salvación (9): queda aturdido. Goblin 2 supera la salvación (15).");
  });

  it("con daño a la mitad o sin daño", () => {
    expect(describeSaveResults([{ entry_id: "a", name: "Orco", total: 16, passed: true, damage: 0 }], [])).toBe(
      "Orco supera la salvación (16), sin daño.",
    );
    expect(describeSaveResults([{ entry_id: "a", name: "Orco", total: 16, passed: true, damage: 14 }], [])).toBe(
      "Orco supera la salvación (16), recibe 14 de daño.",
    );
  });
});
