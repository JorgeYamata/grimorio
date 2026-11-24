import { useOutletContext } from "react-router";
import { updateCharacter } from "../../../db/characterRepository";
import type { Character } from "../../../models/character";
import EditableField from "../../components/EditableField";

export default function NotesTab() {
  const character = useOutletContext<Character>();

  const saveNote = (field: keyof Character["notes"], value: string) =>
    updateCharacter(character.id, { notes: { ...character.notes, [field]: value } });

  return (
    <div className="form">
      <p className="hint">Los cambios se guardan solos al salir de cada campo.</p>

      <EditableField
        label="Descripción física"
        kind="textarea"
        value={character.notes.appearance}
        placeholder="Altura, rasgos, ropa, cicatrices…"
        onSave={(v) => saveNote("appearance", v)}
      />
      <EditableField
        label="Historia"
        kind="textarea"
        value={character.notes.backstory}
        placeholder="De dónde viene, qué busca…"
        onSave={(v) => saveNote("backstory", v)}
      />
      <EditableField
        label="Notas personales"
        kind="textarea"
        value={character.notes.personal}
        placeholder="Pistas, nombres, deudas pendientes…"
        onSave={(v) => saveNote("personal", v)}
      />
    </div>
  );
}