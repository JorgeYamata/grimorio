import { describe, expect, it } from "vitest";
import { FEATS } from "./feats";

describe("dotes del SRD", () => {
  it("tienen las 7 de 2014 y las 19 de 2024", () => {
    expect(FEATS.filter((feat) => feat.edition === "2014")).toHaveLength(7);
    expect(FEATS.filter((feat) => feat.edition === "2024")).toHaveLength(19);
  });

  it("todas traen su texto completo", () => {
    for (const feat of FEATS) expect(feat.text.length, feat.id).toBeGreaterThan(40);
  });

  it("2014 usa el texto oficial en español", () => {
    const grappler = FEATS.find((feat) => feat.id === "srd51:grappler");
    expect(grappler?.text).toContain("Has desarrollado las habilidades necesarias para pelear bien");
  });

  it("2024 marca requisitos y beneficios", () => {
    const boon = FEATS.find((feat) => feat.id === "srd521:boon-of-spell-recall");
    expect(boon?.text).toContain("requisito: nivel 19 o más");
    expect(boon?.text).toContain("**Lanzamiento gratuito.**");
  });
});
