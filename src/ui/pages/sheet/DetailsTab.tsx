import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character, CharacterClass } from "../../../models/character";
import EditableField from "../../components/EditableField";

export default function DetailsTab() {
  const character = useOutletContext<Character>();
  const mainClass = character.classes[0];

  const save = (changes: Parameters<typeof updateCharacter>[1]) => updateCharacter(character.id, changes);

  const saveMainClass = (changes: Partial<CharacterClass>) =>
    save({ classes: [{ ...mainClass, ...changes }, ...character.classes.slice(1)] });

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

      <p className="muted">
        Reglas {character.edition}. La edición no se cambia después de crear el personaje, para no mezclar
        reglas. Para jugarlo con la otra edición, crea un personaje nuevo.
      </p>
    </div>
  );
}