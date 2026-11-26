import { describe, expect, it } from "vitest";
import { toggleCondition } from "./conditions";

describe("toggleCondition", () => {
  it("activa y desactiva una condición sin afectar las demás", () => {
    const poisoned = toggleCondition(["prone"], "poisoned");
    expect(poisoned).toEqual(["prone", "poisoned"]);
    expect(toggleCondition(poisoned, "poisoned")).toEqual(["prone"]);
  });
});