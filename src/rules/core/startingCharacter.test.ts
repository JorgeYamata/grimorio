import { describe, expect, it } from "vitest";
import { findBackground, findClass, findSpecies } from "../../content/characterOptions";
import { startingData } from "./startingCharacter";

let counter = 0;
const newId = () => `id${++counter}`;

describe("startingData", () => {
  it("2014: la raza da aumentos y velocidad; la clase, salvaciones y PG", () => {
    const data = startingData(
      {
        className: "",
        classDefinition: findClass("2014", "fighter"),
        speciesName: "",
        species: findSpecies("srd51:hill-dwarf"),
        backgroundName: "",
        background: findBackground("srd51:acolyte"),
      },
      newId,
    );

    expect(data.classes[0]).toMatchObject({ name: "Guerrero", classId: "fighter", hitDie: 10, casterType: "none" });
    expect(data.proficiencies.saves).toEqual(["str", "con"]);
    expect(data.combat).toMatchObject({ speed: 25, hpMax: 11, hpCurrent: 11 }); // d10 + CON 12 (+1)
    expect(data.abilityBonuses.map((bonus) => [bonus.ability, bonus.value])).toEqual([
      ["con", 2],
      ["wis", 1],
    ]);
    expect(data.proficiencies.skills).toEqual([
      { id: "insight", level: "proficient" },
      { id: "religion", level: "proficient" },
    ]);
    expect(data.feats).toEqual([]);
  });

  it("2024: el trasfondo da habilidades y su dote de origen; la especie no da aumentos", () => {
    const data = startingData(
      {
        className: "",
        classDefinition: findClass("2024", "rogue"),
        speciesName: "",
        species: findSpecies("srd521:goliath"),
        backgroundName: "",
        background: findBackground("srd521:criminal"),
      },
      newId,
    );

    expect(data.combat).toMatchObject({ speed: 35, hpMax: 8 });
    expect(data.abilityBonuses).toEqual([]);
    expect(data.feats[0]).toMatchObject({ name: "Alerta", source: "Trasfondo: Criminal" });
    expect(data.proficiencies.skills.map((skill) => skill.id)).toEqual(["sleightOfHand", "stealth"]);
  });

  it("usa las puntuaciones elegidas: los PG iniciales cuentan la CON tirada más la de la raza", () => {
    const data = startingData(
      {
        className: "",
        classDefinition: findClass("2014", "fighter"),
        speciesName: "",
        species: findSpecies("srd51:hill-dwarf"),
        backgroundName: "",
        abilityScores: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
      },
      newId,
    );
    expect(data.abilityScores.str).toBe(15);
    expect(data.combat.hpMax).toBe(13); // d10 + CON 16 (14 + 2 de enano) = +3
  });

  it("acepta clase, especie y trasfondo escritos a mano", () => {
    const data = startingData(
      { className: "Artífice", speciesName: "Kenku", backgroundName: "Marinero" },
      newId,
    );
    expect(data.classes[0]).toMatchObject({ name: "Artífice", classId: null, hitDie: 8 });
    expect(data).toMatchObject({ species: "Kenku", speciesId: null, background: "Marinero", backgroundId: null });
  });
});
