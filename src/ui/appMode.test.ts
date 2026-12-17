import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAppMode, setAppMode } from "./appMode";

describe("modo de la app", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("empieza en Jugador", () => {
    expect(getAppMode()).toBe("player");
  });

  it("recuerda el modo DM", () => {
    setAppMode("dm");
    expect(getAppMode()).toBe("dm");
    setAppMode("player");
    expect(getAppMode()).toBe("player");
  });
});
