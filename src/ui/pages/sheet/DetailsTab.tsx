import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import {
  casterTypeSchema,
  type Ability,
  type CasterType,
  type Character,
  type CharacterClass,
} from "../../../models/character";
import { ABILITIES } from "../../../rules/core/skills";
import EditableField from "../../components/EditableField";
import { abilityLabels } from "../../labels";
import { casterTypeLabels } from "../../spellLabels";

export default function DetailsTab() {
  const character = useOutletContext<Character>();
  const mainClass = character.classes[0];

  const save = (changes: Parameters<typeof updateCharacter>[1]) => updateCharacter(character.id, changes);

  const saveMainClass = (changes: Partial<CharacterClass>) =>
    save({ classes: [{ ...mainClass, ...changes }, ...character.classes.slice(1)] });

  // Si el máximo baja, la inspiración actual se ajusta para no pasarlo.
  const saveMaxInspiration = (max: number) =>
    save({
      houseRules: { ...character.houseRules, maxInspiration: max },
      inspiration: Math.min(character.inspiration, max),
    });

  return (
    <div className="form">
      <p className="hint">Los cambios se guardan solos al salir de cada campo.</p>

      <EditableField label="Nombre" value={character.name} onSave={(v) => save({ name: v })} />

      <div className="field-row">
        <EditableField label="Clase" value={mainClass.name} onSave={(v) => saveMainClass({ name: v })} />
        <EditableField label="Subclase" value={mainClass.subclass} onSave={(v) => saveMainClass({ subclass: v })} />
        <EditableField
          label="Nivel"
          kind="number"
          min={1}
          value={mainClass.level}
          onSave={(v) => saveMainClass({ level: Number(v) })}
        />
      </div>

      <div className="edit-grid">
        <label className="field">
          <span>Tipo de lanzador de conjuros</span>
          <select
            value={mainClass.casterType}
            onChange={(event) => void saveMainClass({ casterType: event.target.value as CasterType })}
          >
            {casterTypeSchema.options.map((casterType) => (
              <option key={casterType} value={casterType}>
                {casterTypeLabels[casterType]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Característica para conjuros</span>
          <select
            value={mainClass.spellAbility ?? ""}
            onChange={(event) =>
              void saveMainClass({
                spellAbility: event.target.value === "" ? null : (event.target.value as Ability),
              })
            }
          >
            <option value="">Ninguna</option>
            {ABILITIES.map((ability) => (
              <option key={ability} value={ability}>
                {abilityLabels[ability].long}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="hint">
        Completo: bardo, clérigo, druida, hechicero, mago. Medio: paladín, explorador. Un tercio: caballero
        arcano, embaucador arcano. Pacto: brujo. En la Etapa 7 se llenará solo al elegir la clase de una lista.
      </p>

      {character.classes.length > 1 && (
        <p className="hint">Aquí se edita la primera clase. La multiclase completa llega en la Etapa 7.</p>
      )}

      <EditableField
        label={character.edition === "2014" ? "Raza" : "Especie"}
        value={character.species}
        onSave={(v) => save({ species: v })}
      />
      <EditableField label="Trasfondo" value={character.background} onSave={(v) => save({ background: v })} />
      <EditableField label="Alineamiento" value={character.alignment} onSave={(v) => save({ alignment: v })} />
      <EditableField
        label="Puntos de experiencia"
        kind="number"
        min={0}
        value={character.xp}
        onSave={(v) => save({ xp: Number(v) })}
      />

      <EditableField
        label="Máximo de inspiración (por reglas es 1; súbelo si tu mesa lo permite)"
        kind="number"
        min={1}
        value={character.houseRules.maxInspiration}
        onSave={(v) => saveMaxInspiration(Number(v))}
      />

      <p className="muted">
        Reglas {character.edition}. La edición no se cambia después de crear el personaje, para no mezclar
        reglas. Para jugarlo con la otra edición, crea un personaje nuevo.
      </p>
    </div>
  );
}