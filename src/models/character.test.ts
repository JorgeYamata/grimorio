import { describe, expect, it } from "vitest";
import { editionSchema, totalLevel } from "./character";

describe("totalLevel", () => {
  it("usa el nivel de la única clase", () => {
    expect(totalLevel({ classes: [{ level: 5 }] })).toBe(5);
  });

  it("suma los niveles en multiclase", () => {
    expect(totalLevel({ classes: [{ level: 3 }, { level: 2 }] })).toBe(5);
  });
});

describe("editionSchema", () => {
  it("solo acepta 2014 y 2024", () => {
    expect(editionSchema.safeParse("2014").success).toBe(true);
    expect(editionSchema.safeParse("2024").success).toBe(true);
    expect(editionSchema.safeParse("2018").success).toBe(false);
  });
});
