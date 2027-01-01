import { describe, expect, it } from "vitest";
import { checkPassword, cleanEmailCode, passwordProblem } from "./password";

describe("contraseñas nuevas", () => {
  it("acepta una buena", () => {
    expect(passwordProblem("lluvia-azul-77")).toBeNull();
    expect(passwordProblem("Ñandú volador 3")).toBeNull();
  });
  it("rechaza cortas, sin número o sin letra", () => {
    expect(passwordProblem("abz1")).toContain("8 caracteres");
    expect(passwordProblem("lluviaazulada")).toContain("número");
    expect(passwordProblem("8305172946")).toContain("letra");
  });
  it("rechaza las fáciles de adivinar", () => {
    for (const bad of ["Dragon2024!", "password1", "contraseña99", "qwerty123"]) {
      expect(passwordProblem(bad)).toContain("adivinar");
    }
    expect(passwordProblem("fedro1990xx", "fedro@correo.com")).toContain("adivinar");
    expect(checkPassword("12345678").find((check) => check.id === "guess")?.ok).toBe(false);
  });
  it("rechaza las que el cifrado cortaría", () => {
    expect(passwordProblem(`a1${"ñ".repeat(40)}`)).toContain("larga");
  });
  it("limpia el código del correo", () => {
    expect(cleanEmailCode(" 123 456 ")).toBe("123456");
  });
});
