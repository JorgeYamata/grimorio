import { describe, expect, it } from "vitest";
import type { ShownRoll } from "../../models/tableRoll";
import { lastDamageRoll } from "./lastDamage";

const shown = (label: string, total: number, at: string, mine = true): ShownRoll => ({
  id: label,
  who: "Tú",
  label,
  formula: "1d8+3",
  mode: "normal",
  result: { terms: [], modifier: 0, total, natural: null },
  secret: false,
  tableId: null,
  tableName: null,
  at,
  mine,
});

describe("último daño del jugador", () => {
  const now = new Date("2026-12-18T12:00:00Z").getTime();

  it("toma la tirada de daño más reciente y limpia su nombre", () => {
    const history = [
      shown("Ataque con Espada larga", 17, "2026-12-18T11:59:00Z"),
      shown("Daño de Espada larga", 9, "2026-12-18T11:58:00Z"),
    ];
    expect(lastDamageRoll(history, now)).toEqual({ amount: 9, label: "Espada larga" });
    expect(lastDamageRoll([shown("Crítico de Daga", 12, "2026-12-18T11:59:00Z")], now)).toEqual({
      amount: 12,
      label: "Daga (crítico)",
    });
    expect(
      lastDamageRoll([shown("Bola de fuego (nivel 3): daño de fuego", 28, "2026-12-18T11:59:00Z")], now)?.label,
    ).toBe("Bola de fuego (nivel 3)");
  });

  it("ignora las viejas y las de otros", () => {
    expect(lastDamageRoll([shown("Daño de Daga", 4, "2026-12-18T11:30:00Z")], now)).toBeNull();
    expect(lastDamageRoll([shown("Daño de Daga", 4, "2026-12-18T11:59:00Z", false)], now)).toBeNull();
  });
});
