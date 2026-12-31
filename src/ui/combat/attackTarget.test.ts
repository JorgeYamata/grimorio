import { describe, expect, it } from "vitest";
import type { ShownRoll } from "../../models/tableRoll";
import {
  getAttackTargetState,
  noteAttackRoll,
  noteDamageRoll,
  selectTarget,
  setTargetOptions,
  targetSuffix,
} from "./attackTarget";

function shown(id: string, total: number, natural: number | null, label = ""): ShownRoll {
  return {
    id,
    who: "Ullr",
    label,
    formula: "1d20+5",
    mode: "normal",
    result: { terms: [], modifier: 0, total, natural },
    secret: false,
    tableId: null,
    tableName: null,
    at: "",
    mine: true,
  } as ShownRoll;
}

describe("objetivo de los ataques", () => {
  it("decide si impacta y ofrece aplicar el daño solo si impactó", () => {
    setTargetOptions("ch", [
      { id: "g1", name: "Goblin", ac: 15 },
      { id: "x", name: "Sombra rara", ac: null },
    ]);
    expect(targetSuffix("ch")).toBe("");
    selectTarget("g1");
    expect(targetSuffix("ch")).toBe(" → Goblin");

    noteAttackRoll("ch", shown("a1", 14, 9));
    expect(getAttackTargetState().last?.outcome).toBe("miss");
    noteDamageRoll("ch", shown("d1", 7, null, "Daño de Puño"), false);
    expect(getAttackTargetState().pending).toBeNull();

    noteAttackRoll("ch", shown("a2", 25, 20));
    expect(getAttackTargetState().last?.outcome).toBe("critical");
    noteDamageRoll("ch", shown("d2", 13, null, "Crítico de Puño"), true);
    expect(getAttackTargetState().pending).toMatchObject({ amount: 13, label: "Puño", critical: true });
  });

  it("si la criatura no es del bestiario, deja aplicar el daño", () => {
    selectTarget("x");
    noteAttackRoll("ch", shown("a3", 12, 7));
    expect(getAttackTargetState().last?.outcome).toBe("unknown");
    noteDamageRoll("ch", shown("d3", 5, null, "Daño de Puño"), false);
    expect(getAttackTargetState().pending?.targetName).toBe("Sombra rara");
  });

  it("otro personaje no usa el objetivo", () => {
    expect(targetSuffix("otro")).toBe("");
  });
});
