import { describe, expect, it } from "vitest";
import { spellSchema } from "../../models/spell";
import { SRD_SPELLS } from "./spells";

describe("hechizos del SRD incluidos", () => {
  it("todos cumplen el formato de hechizo", () => {
    for (const spell of SRD_SPELLS) {
      expect(() => spellSchema.parse(spell), spell.id).not.toThrow();
    }
  });

  it("no hay ids repetidos", () => {
    const ids = SRD_SPELLS.map((spell) => spell.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada hechizo indica correctamente su edición y fuente", () => {
    for (const spell of SRD_SPELLS) {
      if (spell.edition === "2014") {
        expect(spell.id.startsWith("srd51:")).toBe(true);
        expect(spell.source).toBe("SRD 5.1");
      } else {
        expect(spell.id.startsWith("srd521:")).toBe(true);
        expect(spell.source).toBe("SRD 5.2.1");
      }
    }
  });
});