import { buildCatalog } from "../../content/spellCatalog";
import { getCharacter, updateCharacter } from "../../db/characterRepository";
import { listCustomSpells } from "../../db/spellRepository";
import type { Character } from "../../models/character";
import { breaksConcentration, concentrationDc, savePassed } from "../../models/saves";
import { computeStats } from "../../rules/characterStats";
import type { RollMode } from "../../rules/dice";
import { roll } from "../dice/diceStore";
import { pushNotice } from "./notices";
import { addPrompt, findPrompt, removePrompt } from "./prompts";

// Concentración automática: al recibir daño, salvación de Constitución (CD 10 o la mitad del daño);
// si falla, cae a 0 PG o queda incapacitado, se pierde el hechizo.

async function spellName(spellId: string): Promise<string> {
  try {
    return buildCatalog(await listCustomSpells()).find(spellId)?.name ?? "tu hechizo";
  } catch {
    return "tu hechizo";
  }
}

let counter = 0;

// Quita la concentración (si sigue en el mismo hechizo) y avisa, con "Deshacer".
async function dropConcentration(characterId: string, spellId: string, why: string) {
  const character = await getCharacter(characterId);
  if (!character || character.spellcasting.concentration !== spellId) return;
  await updateCharacter(character.id, { spellcasting: { ...character.spellcasting, concentration: null } });
  pushNotice({
    id: `concentracion-${characterId}-${++counter}`,
    kind: "info",
    text: `${character.name} pierde la concentración en ${await spellName(spellId)}: ${why}.`,
    characterId: character.id,
    before: null,
    hpAfter: 0,
    hpMax: 0,
    undo: { concentration: spellId },
  });
}

// Llamar después de restar daño a la hoja (DM, salvación o a mano).
export async function afterDamage(before: Character, damage: number, hpAfter: number): Promise<void> {
  const spellId = before.spellcasting.concentration;
  if (!spellId || damage <= 0) return;
  if (hpAfter <= 0) return dropConcentration(before.id, spellId, "cayó a 0 PG");
  const bonus = computeStats(before).saves.find((entry) => entry.ability === "con")?.bonus ?? 0;
  addPrompt({
    kind: "concentration",
    id: `concentracion-${before.id}-${++counter}`,
    character: before,
    bonus,
    dc: concentrationDc(damage, before.edition),
    damage,
    spellId,
    spellName: await spellName(spellId),
  });
}

// Un estado que incapacita (aturdido, paralizado…) también rompe la concentración.
export async function afterCondition(character: Character, condition: string): Promise<void> {
  const spellId = character.spellcasting.concentration;
  if (spellId && breaksConcentration(condition)) await dropConcentration(character.id, spellId, "quedó incapacitado");
}

export async function rollConcentration(id: string, mode: RollMode): Promise<void> {
  const prompt = findPrompt(id);
  if (prompt?.kind !== "concentration") return;
  removePrompt(id);
  const sign = prompt.bonus >= 0 ? "+" : "";
  const shown = await roll({
    formula: `1d20${sign}${prompt.bonus}`,
    mode,
    label: `Concentración CD ${prompt.dc} (${prompt.spellName})`,
    character: prompt.character,
    online: true,
  });
  if (!shown) return;
  const total = shown.result.total;
  if (savePassed(total, prompt.dc)) {
    pushNotice({
      id: `${id}-ok`,
      kind: "info",
      text: `¡Mantienes la concentración en ${prompt.spellName}! (${total} contra CD ${prompt.dc})`,
      characterId: null,
      before: null,
      hpAfter: 0,
      hpMax: 0,
    });
  } else {
    await dropConcentration(
      prompt.character.id,
      prompt.spellId,
      `falló la salvación (${total} contra CD ${prompt.dc})`,
    );
  }
}
