import { describe, expect, it } from "vitest";
import { planSync } from "./syncPlan";

const at = (id: string, updatedAt: string) => ({ id, updatedAt });

describe("planSync", () => {
  it("sube lo que solo está aquí y baja lo que solo está en la nube", () => {
    const plan = planSync([at("a", "2026-12-01T10:00:00Z")], [at("b", "2026-12-01T10:00:00Z")], new Set());
    expect(plan).toEqual({ upload: ["a"], download: ["b"], deleteRemote: [] });
  });

  it("gana la versión más reciente, aunque las fechas tengan formato distinto", () => {
    const plan = planSync(
      [at("nuevo-aqui", "2026-12-02T10:00:00.000Z"), at("nuevo-alla", "2026-12-01T10:00:00.000Z")],
      [at("nuevo-aqui", "2026-12-01T10:00:00+00:00"), at("nuevo-alla", "2026-12-02T10:00:00+00:00")],
      new Set(),
    );
    expect(plan.upload).toEqual(["nuevo-aqui"]);
    expect(plan.download).toEqual(["nuevo-alla"]);
  });

  it("con la misma fecha no hace nada", () => {
    const plan = planSync([at("a", "2026-12-01T10:00:00.000Z")], [at("a", "2026-12-01T10:00:00+00:00")], new Set());
    expect(plan).toEqual({ upload: [], download: [], deleteRemote: [] });
  });

  it("lo borrado para siempre aquí se borra de la nube en vez de volver a bajarse", () => {
    const plan = planSync([], [at("a", "2026-12-01T10:00:00Z")], new Set(["a"]));
    expect(plan).toEqual({ upload: [], download: [], deleteRemote: ["a"] });
  });
});
