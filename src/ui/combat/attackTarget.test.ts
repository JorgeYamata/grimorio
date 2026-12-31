import { describe, expect, it } from "vitest";
import type { ShownRoll } from "../../models/tableRoll";
import {
  getAttackTargetState,
  noteAttackRoll,
  noteDamageRoll,
  noteExtraDamage,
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
      { id: "g1", name: "Goblin", ac: 15, saves: null },
      { id: "x", name: "Sombra rara", ac: null, saves: null },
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

describe("daño extra y aviso del DM", () => {
  it("suma el daño extra al golpe por aplicar", () => {
    setTargetOptions("pal", [{ id: "o1", name: "Orco", ac: 13, saves: null }]);
    selectTarget("o1");
    noteAttackRoll("pal", shown("b1", 18, 12));
    noteDamageRoll("pal", shown("b2", 9, null, "Daño de Espada larga (cortante)"), false);
    noteExtraDamage("pal", shown("b3", 11, null, "Castigo divino"), "Castigo divino");
    expect(getAttackTargetState().pending).toMatchObject({ amount: 20, rollId: "b3" });
    expect(getAttackTargetState().pending?.label).toContain("Castigo divino");
  });

  it("si el DM lo oculta, la app no decide si impacta", () => {
    setTargetOptions("pal", [{ id: "o1", name: "Orco", ac: 13, saves: null }], false);
    selectTarget("o1");
    noteAttackRoll("pal", shown("c1", 18, 12));
    expect(getAttackTargetState().last?.outcome).toBe("unknown");
    noteAttackRoll("pal", shown("c2", 25, 20));
    expect(getAttackTargetState().last?.outcome).toBe("critical");
  });
});
