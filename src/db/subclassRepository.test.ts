import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearLocalData } from "../cloud/syncEngine";
import { draftErrors } from "../ui/subclasses/subclassDraft";
import { describeSubclassEffect, newEffect } from "../ui/subclasses/subclassEffects";
import { db } from "./database";
import { importPack, installedPacks } from "./packRepository";
import { parsePackJson } from "../content/packs/packFormat";
import { deleteOwnSubclass, listOwnSubclasses, saveOwnSubclass, type SubclassDraft } from "./subclassRepository";

const draft: SubclassDraft = {
  edition: "2024",
  classId: "barbarian",
  name: "Senda del Trueno",
  intro: "Furia con relámpagos.",
  features: [
    {
      level: 6,
      name: "Piel de tormenta",
      description: "",
      effects: [{ kind: "bonus", target: "ac", value: 1, addProficiency: false, condition: "always" }],
    },
    {
      level: 3,
      name: "Golpe atronador",
      description: "",
      effects: [{ kind: "extraDamage", dice: "1d6", damageType: "thunder", note: "una vez por turno" }],
    },
  ],
};

beforeEach(async () => {
  await clearLocalData();
});

describe("subclases creadas en el asistente", () => {
  it("se guardan en el paquete Mis subclases, ordenadas por nivel", async () => {
    const saved = await saveOwnSubclass(draft);
    expect(saved.id).toMatch(/^pack:mis-subclases:2024:senda-del-trueno-[a-z0-9]+$/);
    expect(saved.source).toBe("Mis subclases");
    expect(saved.features.map((feature) => feature.level)).toEqual([3, 6]);
    expect(installedPacks([], await db.subclasses.toArray())[0]).toMatchObject({ name: "Mis subclases" });
  });

  it("al cambiar de edición cambia el id y el anterior se borra también de la nube", async () => {
    const saved = await saveOwnSubclass(draft);
    const moved = await saveOwnSubclass({ ...draft, edition: "2014", name: "Otro nombre" }, saved.id);
    expect(moved.id.split(":").slice(3)).toEqual(saved.id.split(":").slice(3)); // misma clave
    expect((await listOwnSubclasses()).map((item) => item.id)).toEqual([moved.id]);
    expect(await db.tombstones.get(`subclasses:${saved.id}`)).toBeTruthy();
    await deleteOwnSubclass(moved.id);
    expect(await listOwnSubclasses()).toEqual([]);
  });

  it("explica los errores por rasgo y efecto", () => {
    const broken: SubclassDraft = {
      ...draft,
      features: [
        { level: 3, name: "Golpe", description: "", effects: [{ ...newEffect("extraDamage"), dice: "seis" } as never] },
      ],
    };
    expect(draftErrors(broken)).toEqual(["Rasgo 1 (Golpe), efecto 1: los dados se escriben como 1d6 o 2d8+3"]);
    expect(draftErrors({ ...draft, name: " " })).toEqual(["Falta el nombre de la subclase."]);
    expect(draftErrors(draft)).toEqual([]);
  });

  it("describe cada efecto en una línea", () => {
    expect(describeSubclassEffect(draft.features[0].effects[0])).toBe("+1 a la CA");
    expect(describeSubclassEffect(draft.features[1].effects[0])).toBe("Daño extra: 1d6 de trueno (una vez por turno)");
    expect(
      describeSubclassEffect({
        kind: "resource",
        name: "Trueno",
        uses: "proficiency",
        fixed: 1,
        ability: "wis",
        recharge: "short",
        dice: "",
      }),
    ).toBe("Trueno: usos igual a tu bonificador por competencia, se recuperan tras un descanso corto o largo");
  });

  it("no deja importar un paquete con el nombre reservado", async () => {
    const pack = parsePackJson(
      JSON.stringify({
        formato: "grimorio-paquete",
        nombre: "Mis subclases",
        subclases: [{ nombre: "X", clase: "Mago" }],
      }),
    );
    await expect(importPack(pack)).rejects.toThrow(/cambia el nombre del paquete/);
  });
});
