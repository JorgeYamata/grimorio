import { useState } from "react";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import { spendPactSlot, spendSlot } from "../../models/spellbook";
import type { CharacterStats } from "../../rules/characterStats";
import { canSmite, smiteDice } from "../../rules/core/classCombat";
import { classResources, resourceKey } from "../../rules/core/classFeatures";
import { roll } from "../dice/diceStore";
import { noteExtraDamage } from "../combat/attackTarget";

// Castigo divino del paladín: al impactar cuerpo a cuerpo gasta un espacio de conjuro y tira el daño radiante.
// 2024: es un conjuro (acción adicional) y una vez al día se puede lanzar gratis.
export default function SmitePanel({
  character,
  stats,
  online,
}: {
  character: Character;
  stats: CharacterStats;
  online: boolean;
}) {
  const [fiendOrUndead, setFiendOrUndead] = useState(false);
  const [critical, setCritical] = useState(false);
  if (!canSmite(character)) return null;

  const { spellcasting } = character;
  const slots = stats.spellcasting.slots
    .map((total, index) => ({ level: index + 1, remaining: Math.max(0, total - spellcasting.slotsUsed[index]), total }))
    .filter((slot) => slot.total > 0);
  const pact = stats.spellcasting.pact;
  const pactRemaining = Math.max(0, pact.count - spellcasting.pactSlotsUsed);
  const free =
    character.edition === "2024"
      ? classResources(character, stats.modifiers, stats.proficiencyBonus).find(
          (status) => status.key === resourceKey("paladin", "freeSmite"),
        )
      : undefined;
  const options = { fiendOrUndead, critical };

  const smite = (slotLevel: number, spend: () => Partial<Character>) => {
    const dice = smiteDice(character.edition, slotLevel, options);
    void updateCharacter(character.id, spend());
    void roll({ formula: dice, label: `Castigo divino (nivel ${slotLevel}): daño radiante`, character, online }).then(
      (result) => {
        if (result) noteExtraDamage(character.id, result, "Castigo divino"); // se suma al golpe por aplicar
      },
    );
  };

  return (
    <div className="smite-panel">
      <strong>✨ Castigo divino</strong>
      <span className="hint">
        {character.edition === "2024"
          ? "Acción adicional justo después de impactar con un arma cuerpo a cuerpo o un golpe desarmado."
          : "Al impactar con un arma cuerpo a cuerpo."}{" "}
        Gasta el espacio y tira el daño radiante.
      </span>
      <div className="attack-actions">
        {slots.map((slot) => (
          <button
            key={slot.level}
            type="button"
            className="roll-button"
            disabled={slot.remaining === 0}
            onClick={() => smite(slot.level, () => ({ spellcasting: spendSlot(spellcasting, slot.level, slot.total) }))}
          >
            Nv {slot.level} · {smiteDice(character.edition, slot.level, options)} ({slot.remaining})
          </button>
        ))}
        {pact.count > 0 && (
          <button
            type="button"
            className="roll-button"
            disabled={pactRemaining === 0}
            onClick={() => smite(pact.level, () => ({ spellcasting: spendPactSlot(spellcasting, pact.count) }))}
          >
            Pacto nv {pact.level} · {smiteDice(character.edition, pact.level, options)} ({pactRemaining})
          </button>
        )}
        {free && (
          <button
            type="button"
            className="roll-button"
            disabled={free.remaining === 0}
            title="Una vez por descanso largo, sin gastar espacio"
            onClick={() =>
              smite(1, () => ({ resourcesUsed: { ...(character.resourcesUsed ?? {}), [free.key]: free.used + 1 } }))
            }
          >
            Gratis · {smiteDice(character.edition, 1, options)} ({free.remaining})
          </button>
        )}
      </div>
      <div className="checkbox-row">
        <label className="checkbox">
          <input type="checkbox" checked={fiendOrUndead} onChange={(e) => setFiendOrUndead(e.target.checked)} />
          Contra no muerto o infernal (+1d8)
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} />
          Fue crítico (dobla los dados)
        </label>
      </div>
      {slots.length === 0 && pact.count === 0 && !free && (
        <p className="hint">No tienes espacios de conjuro todavía.</p>
      )}
    </div>
  );
}
