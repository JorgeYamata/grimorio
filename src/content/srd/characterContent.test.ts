import { describe, expect, it } from "vitest";
import { featInstanceSchema } from "../../models/character";
import { featFromDefinition } from "../../models/traits";
import { backgroundsFor, classesFor, findFeat, matchClassId, speciesFor } from "../characterOptions";
import { BACKGROUNDS } from "./backgrounds";
import { CLASSES } from "./classes";
import { FEATS } from "./feats";
import { SPECIES } from "./species";

describe("contenido de reglas incluido", () => {
  it("hay 12 clases en cada edición, sin repetir", () => {
    for (const edition of ["2014", "2024"] as const) {
      const ids = classesFor(edition).map((definition) => definition.id);
      expect(ids).toHaveLength(12);
      expect(new Set(ids).size).toBe(12);
    }
  });

  it("en 2024 todas las clases eligen subclase en el nivel 3", () => {
    expect(classesFor("2024").every((definition) => definition.subclassLevel === 3)).toBe(true);
  });

  it("hay 9 especies por edición y los ids no se repiten", () => {
    expect(speciesFor("2014")).toHaveLength(9);
    expect(speciesFor("2024")).toHaveLength(9);
    const allIds = [...SPECIES, ...BACKGROUNDS, ...FEATS].map((entry) => entry.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("en 2024 las especies no dan aumentos y cada trasfondo ofrece 3 características y una dote existente", () => {
    expect(speciesFor("2024").every((definition) => definition.abilityBonuses.length === 0)).toBe(true);
    for (const background of backgroundsFor("2024")) {
      expect(background.abilityOptions).toHaveLength(3);
      expect(findFeat(background.originFeatId)?.edition).toBe("2024");
    }
  });

  it("cada contenido indica su edición en el id", () => {
    for (const entry of [...SPECIES, ...BACKGROUNDS, ...FEATS]) {
      expect(entry.id.startsWith(entry.edition === "2014" ? "srd51:" : "srd521:")).toBe(true);
    }
    expect(CLASSES.every((definition) => definition.source === (definition.edition === "2014" ? "SRD 5.1" : "SRD 5.2.1"))).toBe(true);
  });

  it("todas las dotes se pueden copiar a un personaje con un formato válido", () => {
    for (const definition of FEATS) {
      expect(() => featInstanceSchema.parse(featFromDefinition(definition, "Prueba", "x"))).not.toThrow();
    }
  });

  it("reconoce nombres de clase escritos a mano", () => {
    expect(matchClassId("Clérigo")).toBe("cleric");
    expect(matchClassId("clériga")).toBe("cleric");
    expect(matchClassId("Bruja")).toBe("warlock");
    expect(matchClassId("Artífice")).toBeNull();
  });
});
