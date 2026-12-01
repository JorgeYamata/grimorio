import { describe, expect, it } from "vitest";
import type { Spell } from "../models/spell";
import { buildCatalog, isCustomSpell } from "./spellCatalog";
import { SRD_SPELLS } from "./srd/spells";

const custom: Spell = {
  ...SRD_SPELLS[0],
  id: "custom:abc",
  source: "Personalizado",
  name: "Rayo arcano casero",
  edition: "2024",
};

describe("buildCatalog", () => {
  it("une el SRD con los hechizos personalizados y los encuentra por id", () => {
    const catalog = buildCatalog([custom]);
    expect(catalog.all).toHaveLength(SRD_SPELLS.length + 1);
    expect(catalog.find("custom:abc")?.name).toBe("Rayo arcano casero");
    expect(catalog.find("srd521:fireball")?.name).toBe("Bola de fuego");
    expect(isCustomSpell(custom)).toBe(true);
  });

  it("filtra por edición incluyendo los personalizados", () => {
    const catalog = buildCatalog([custom]);
    expect(catalog.forEdition("2024").some((spell) => spell.id === "custom:abc")).toBe(true);
    expect(catalog.forEdition("2014").some((spell) => spell.id === "custom:abc")).toBe(false);
  });
});