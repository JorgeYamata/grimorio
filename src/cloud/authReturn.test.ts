import { describe, expect, it } from "vitest";
import { parseAuthReturn } from "./authReturn";

const base = "https://jorgeyamata.github.io/grimorio/";

describe("regreso de Google o del correo", () => {
  it("una dirección normal no cambia", () => {
    expect(parseAuthReturn(`${base}#/unirse/ABC123`, "")).toEqual({ errorMessage: "", cleanUrl: null });
  });
  it("con código, conserva el código y regresa a la pantalla guardada", () => {
    expect(parseAuthReturn(`${base}?code=xyz`, "#/unirse/ABC123").cleanUrl).toBe(`${base}?code=xyz#/unirse/ABC123`);
    expect(parseAuthReturn(`${base}?code=xyz`, "").cleanUrl).toBe(`${base}?code=xyz#/ajustes`);
  });
  it("con error, lo explica y limpia la dirección", () => {
    const expired = parseAuthReturn(`${base}#error=access_denied&error_code=otp_expired&error_description=x`, "");
    expect(expired.errorMessage).toContain("venció");
    expect(expired.cleanUrl).toBe(`${base}#/ajustes`);
    const cancelled = parseAuthReturn(`${base}?error=access_denied&error_description=nope`, "#/mesas");
    expect(cancelled.errorMessage).toContain("No se completó");
    expect(cancelled.cleanUrl).toBe(`${base}#/mesas`);
  });
});
