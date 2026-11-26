import { describe, expect, it } from "vitest";
import { defaultProficiencies } from "./character";
import { nextSkillLevel, setSkillLevel, toggleSaveProficiency } from "./proficiencies";

describe("toggleSaveProficiency", () => {
  it("agrega y quita la competencia en una salvación", () => {
    const withDex = toggleSaveProficiency(defaultProficiencies(), "dex");
    expect(withDex.saves).toEqual(["dex"]);
    expect(toggleSaveProficiency(withDex, "dex").saves).toEqual([]);
  });
});

describe("setSkillLevel", () => {
  it("agrega, cambia y quita una habilidad sin duplicarla", () => {
    let proficiencies = setSkillLevel(defaultProficiencies(), "stealth", "proficient");
    expect(proficiencies.skills).toEqual([{ id: "stealth", level: "proficient" }]);

    proficiencies = setSkillLevel(proficiencies, "stealth", "expertise");
    expect(proficiencies.skills).toEqual([{ id: "stealth", level: "expertise" }]);

    proficiencies = setSkillLevel(proficiencies, "stealth", "none");
    expect(proficiencies.skills).toEqual([]);
  });

  it("no modifica las demás habilidades", () => {
    let proficiencies = setSkillLevel(defaultProficiencies(), "perception", "proficient");
    proficiencies = setSkillLevel(proficiencies, "stealth", "expertise");

    expect(proficiencies.skills).toHaveLength(2);
    expect(proficiencies.skills).toContainEqual({ id: "perception", level: "proficient" });
  });
});

describe("nextSkillLevel", () => {
  it("recorre sin competencia → competencia → pericia → media → sin competencia", () => {
    expect(nextSkillLevel("none")).toBe("proficient");
    expect(nextSkillLevel("proficient")).toBe("expertise");
    expect(nextSkillLevel("expertise")).toBe("half");
    expect(nextSkillLevel("half")).toBe("none");
  });
});