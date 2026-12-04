import { beforeEach, describe, expect, it } from "vitest";
import type { TableRoll } from "../../models/tableRoll";
import { closeTray, getDiceState, receiveRemoteRoll, roll, setMode, setRollContext } from "./diceStore";

const remote = (userId: string): TableRoll => ({
  id: crypto.randomUUID(),
  table_id: "t1",
  user_id: userId,
  roller_name: "Ana",
  character_name: "Lyra",
  label: "Percepción",
  formula: "1d20+2",
  mode: "normal",
  result: { terms: [{ sides: 20, sign: 1, rolls: [15], kept: [15] }], modifier: 2, total: 17, natural: 15 },
  total: 17,
  secret: false,
  created_at: new Date().toISOString(),
});

beforeEach(() => {
  closeTray();
  setRollContext("yo", new Map([["t1", "La Cripta"]]));
});

describe("diceStore", () => {
  it("una tirada local sin mesa queda en el historial y la ventaja se usa una sola vez", async () => {
    setMode("advantage");
    await roll({ formula: "1d20+3", label: "Sigilo" });
    expect(getDiceState().current?.mode).toBe("advantage");
    expect(getDiceState().current?.tableId).toBeNull();
    expect(getDiceState().mode).toBe("normal");
  });

  it("avisa de las tiradas de otros, pero no repite las mías", () => {
    const before = getDiceState().incoming.length;
    receiveRemoteRoll(remote("yo"));
    expect(getDiceState().incoming.length).toBe(before);
    receiveRemoteRoll(remote("ana"));
    const last = getDiceState().incoming.at(-1)!;
    expect(last.who).toBe("Ana · Lyra");
    expect(last.tableName).toBe("La Cripta");
  });

  it("muestra un error claro si la fórmula no se entiende", async () => {
    await roll({ formula: "hola" });
    expect(getDiceState().error).toMatch(/No entiendo/);
  });
});
