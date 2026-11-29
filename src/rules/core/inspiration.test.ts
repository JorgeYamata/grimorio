import { describe, expect, it } from "vitest";
import { gainInspiration, spendInspiration } from "./inspiration";

describe("inspiración", () => {
  it("no se puede tener más del máximo", () => {
    expect(gainInspiration(0, 1)).toBe(1);
    expect(gainInspiration(1, 1)).toBe(1);
    expect(gainInspiration(1, 3)).toBe(2);
  });

  it("gastarla nunca baja de 0", () => {
    expect(spendInspiration(1)).toBe(0);
    expect(spendInspiration(0)).toBe(0);
  });
});