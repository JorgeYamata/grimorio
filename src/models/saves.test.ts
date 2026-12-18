import { describe, expect, it } from "vitest";
import {
  breaksConcentration,
  concentrationDc,
  conditionFromText,
  damageAfterSave,
  damagePhrase,
  parseActionSave,
  parseSaveBonuses,
  savePassed,
  saveSummary,
} from "./saves";

describe("salvaciones en combate", () => {
  it("daño completo, mitad o nada", () => {
    expect(damageAfterSave(28, true, false)).toBe(28);
    expect(damageAfterSave(28, true, true)).toBe(14);
    expect(damageAfterSave(27, true, true)).toBe(13);
    expect(damageAfterSave(28, false, true)).toBe(0);
    expect(damageAfterSave(null, true, false)).toBe(0);
  });

  it("supera si iguala o pasa la CD", () => {
    expect(savePassed(15, 15)).toBe(true);
    expect(savePassed(14, 15)).toBe(false);
  });

  it("lee las salvaciones de un monstruo", () => {
    expect(parseSaveBonuses("Des +6, Con +11, Sab +10")).toEqual({ dex: 6, con: 11, wis: 10 });
    expect(parseSaveBonuses("Fue +4, Car −1")).toEqual({ str: 4, cha: -1 });
    expect(parseSaveBonuses(undefined)).toEqual({});
  });

  it("resume para el jugador sin PG", () => {
    expect(
      saveSummary({
        spell_name: "Bola de fuego",
        results: [
          { name: "Goblin 1", total: 8, passed: false },
          { name: "Goblin 2", total: 17, passed: true },
        ],
      }),
    ).toBe("Bola de fuego: fallaron Goblin 1; superaron la salvación Goblin 2.");
  });

  it("escribe bien el tipo de daño", () => {
    expect(damagePhrase("fuego")).toBe("daño de fuego");
    expect(damagePhrase("cortante")).toBe("daño cortante");
    expect(damagePhrase(null)).toBe("daño");
  });

  it("lee la salvación que pide una acción de monstruo", () => {
    expect(
      parseActionSave(
        "Todas las criaturas situadas en la zona deberán hacer una tirada de salvación de Destreza con CD 21; sufrirán 63 (18d6) de daño de fuego si la fallan o la mitad del daño si la superan.",
      ),
    ).toEqual({ ability: "dex", dc: 21, halfOnSave: true, condition: null });
    expect(parseActionSave("debe superar una tirada de salvación de Sabiduría CD 13 o quedará asustado")).toEqual({
      ability: "wis",
      dc: 13,
      halfOnSave: false,
      condition: "frightened",
    });
    expect(parseActionSave("Ataque con arma cuerpo a cuerpo: +4 a impactar")).toBeNull();
  });

  it("calcula la CD de concentración", () => {
    expect(concentrationDc(7, "2014")).toBe(10);
    expect(concentrationDc(23, "2014")).toBe(11);
    expect(concentrationDc(90, "2014")).toBe(45);
    expect(concentrationDc(90, "2024")).toBe(30);
  });

  it("sabe qué estados rompen la concentración", () => {
    expect(breaksConcentration("stunned")).toBe(true);
    expect(breaksConcentration("prone")).toBe(false);
  });

  it("encuentra el estado que deja una acción", () => {
    expect(conditionFromText("debe superar una tirada de salvación de Sabiduría CD 13 o quedará asustado")).toBe(
      "frightened",
    );
    expect(conditionFromText("o quedará envenenada durante 1 minuto; si queda inconsciente…")).toBe("poisoned");
    expect(conditionFromText("sufrirán 63 (18d6) de daño de fuego")).toBeNull();
  });
});
