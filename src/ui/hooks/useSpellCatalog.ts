import { useLiveQuery } from "dexie-react-hooks";
import { buildCatalog, type SpellCatalog } from "../../content/spellCatalog";
import { listCustomSpells } from "../../db/spellRepository";

// Catálogo completo (SRD + personalizados). Se actualiza solo al crear, editar o borrar hechizos.
export function useSpellCatalog(): SpellCatalog {
  const customSpells = useLiveQuery(listCustomSpells, []) ?? [];
  return buildCatalog(customSpells);
}