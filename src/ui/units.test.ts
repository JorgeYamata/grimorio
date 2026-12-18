import { describe, expect, it } from "vitest";
import { convertDistances, feetToMeters, formatSpeed, metersToFeet } from "./units";

describe("unidades de distancia", () => {
  it("convierte la velocidad guardada en pies", () => {
    expect(formatSpeed(30, "ft")).toBe("30 pies");
    expect(formatSpeed(30, "m")).toBe("9 m");
    expect(formatSpeed(25, "m")).toBe("7,5 m");
    expect(feetToMeters(5)).toBe(1.5);
    expect(metersToFeet(36)).toBe(120);
  });

  it("pasa los textos oficiales en metros a pies", () => {
    expect(convertDistances("36 m", "ft")).toBe("120 pies");
    expect(convertDistances("una esfera de 1,5 m de radio", "ft")).toBe("una esfera de 5 pies de radio");
    expect(convertDistances("su velocidad se reduce en 3 m", "ft")).toBe("su velocidad se reduce en 10 pies");
    expect(convertDistances("30 cm de piedra, 2,5 cm de metal o 90 cm de madera", "ft")).toBe(
      "1 pie de piedra, 1 pulgada de metal o 3 pies de madera",
    );
    expect(convertDistances("un objeto de hasta 0,03 m³", "ft")).toBe("un objeto de hasta 1 pie cúbico");
    expect(convertDistances("deberá gastar 2 m de movimiento por cada metro", "ft")).toBe(
      "deberá gastar 2 pies de movimiento por cada pie",
    );
    expect(convertDistances("Toque", "ft")).toBe("Toque");
    expect(convertDistances("1 minuto", "ft")).toBe("1 minuto");
  });

  it("pasa los textos en pies a metros", () => {
    expect(convertDistances("60 pies", "m")).toBe("18 m");
    expect(convertDistances("Personal (cono de 30 pies)", "m")).toBe("Personal (cono de 9 m)");
    expect(convertDistances("−10 pies de velocidad", "m")).toBe("−3 m de velocidad");
    expect(convertDistances("1 pie de piedra", "m")).toBe("30 cm de piedra");
  });

  it("deja igual el texto que ya está en las unidades elegidas", () => {
    expect(convertDistances("36 m", "m")).toBe("36 m");
    expect(convertDistances("120 pies", "ft")).toBe("120 pies");
  });

  it("convierte alcances de armas a distancia", () => {
    expect(convertDistances("alcance 24/96 m, un objetivo", "ft")).toBe("alcance 80/320 pies, un objetivo");
    expect(convertDistances("alcance 80/320 pies", "m")).toBe("alcance 24/96 m");
  });
});
