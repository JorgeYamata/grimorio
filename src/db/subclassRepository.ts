import { slugify } from "../content/packs/packFormat";
import { OWN_SUBCLASS_PACK, customSubclassSchema, isOwnSubclass, type CustomSubclass } from "../models/subclass";
import { addTombstone, db } from "./database";

// Subclases creadas en el asistente. Viven en el paquete "Mis subclases": se sincronizan con la cuenta
// y el DM puede compartirlas en su mesa como cualquier otro paquete.

export type SubclassDraft = Pick<CustomSubclass, "edition" | "classId" | "name" | "intro" | "features">;

export async function listOwnSubclasses(): Promise<CustomSubclass[]> {
  const all = await db.subclasses.toArray();
  return all.filter(isOwnSubclass).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export async function getOwnSubclass(id: string): Promise<CustomSubclass | undefined> {
  return db.subclasses.get(id);
}

// Clave fija al crearla ("senda-del-trueno-k3f9"): cambiar el nombre después no rompe nada.
function newKey(name: string): string {
  return `${slugify(name) || "subclase"}-${Math.random().toString(36).slice(2, 6)}`;
}

// Valida y guarda. Si cambia la edición, cambia el id: se borra el anterior (también de la nube).
export async function saveOwnSubclass(draft: SubclassDraft, existingId?: string): Promise<CustomSubclass> {
  const key = existingId ? existingId.split(":").slice(3).join(":") : newKey(draft.name);
  const subclass = customSubclassSchema.parse({
    ...draft,
    features: [...draft.features].sort((a, b) => a.level - b.level),
    id: `pack:${OWN_SUBCLASS_PACK.slug}:${draft.edition}:${key}`,
    source: OWN_SUBCLASS_PACK.name,
    aliases: [],
    updatedAt: new Date().toISOString(),
  });
  await db.transaction("rw", db.subclasses, db.tombstones, async () => {
    if (existingId && existingId !== subclass.id) {
      await db.subclasses.delete(existingId);
      await addTombstone("subclasses", existingId);
    }
    await db.subclasses.put(subclass);
  });
  return subclass;
}

export async function deleteOwnSubclass(id: string): Promise<void> {
  await db.transaction("rw", db.subclasses, db.tombstones, async () => {
    await db.subclasses.delete(id);
    await addTombstone("subclasses", id);
  });
}
