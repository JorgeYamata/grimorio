import { describe, expect, it } from "vitest";
import { exhaustionEffects } from "./exhaustion";

describe("exhaustionEffects", () => {
  it("sin agotamiento no hay efectos", () => {
    expect(exhaustionEffects("2024", 0)).toEqual([]);
  });

  it("en 2014 los efectos se acumulan por nivel", () => {
    expect(exhaustionEffects("2014", 2)).toEqual([
      "Desventaja en las pruebas de característica",
      "Velocidad reducida a la mitad",
    ]);
  });

  it("en 2024 resta 2 a las pruebas d20 y 5 pies por nivel", () => {
    expect(exhaustionEffects("2024", 3)).toEqual(["−6 a todas las pruebas d20", "−15 pies de velocidad"]);
  });

  it("el nivel 6 es la muerte en ambas ediciones", () => {
    expect(exhaustionEffects("2014", 6)).toEqual(["Muerte"]);
    expect(exhaustionEffects("2024", 6)).toEqual(["Muerte"]);
  });
});