import { useLiveQuery } from "dexie-react-hooks";
import { deleteForever, listTrash, restoreFromTrash } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import AccountPanel from "../components/AccountPanel";
import BackupPanel from "../components/BackupPanel";
import ContentPacksPanel from "../components/ContentPacksPanel";
import { setDice3dEnabled, useDice3dEnabled } from "../dice3d/settings";
import InstallPanel from "../pwa/InstallPanel";
import { setDistanceUnits, useDistanceUnits, type DistanceUnits } from "../units";
import { characterSubtitle } from "../labels";

export default function SettingsPage() {
  const trash = useLiveQuery(listTrash, []);
  const dice3d = useDice3dEnabled();
  const units = useDistanceUnits();

  async function handleDeleteForever(character: Character) {
    const confirmed = window.confirm(`¿Borrar para siempre a "${character.name}"? Esta acción no se puede deshacer.`);
    if (!confirmed) return;
    await deleteForever(character.id);
  }

  return (
    <section className="settings">
      <h1>Ajustes</h1>

      <AccountPanel />

      <div className="panel">
        <h2>Dados</h2>
        <label className="checkbox">
          <input type="checkbox" checked={dice3d} onChange={(event) => setDice3dEnabled(event.target.checked)} />
          Dados 3D animados
        </label>
        <p className="hint">
          Al tirar, los dados ruedan por la pantalla y caen en el resultado. Si tu teléfono va lento, apágalos: el
          resultado es el mismo.
        </p>
      </div>

      <div className="panel">
        <h2>Unidades</h2>
        <label className="field">
          <span>Distancias</span>
          <select value={units} onChange={(event) => setDistanceUnits(event.target.value as DistanceUnits)}>
            <option value="ft">Pies (30 pies)</option>
            <option value="m">Metros (9 m)</option>
          </select>
        </label>
        <p className="hint">
          Cambia la velocidad, el alcance y las distancias de los hechizos en toda la app. Se usa la equivalencia de los
          libros: 1,5 m = 5 pies.
        </p>
      </div>

      <div className="panel">
        <h2>Papelera</h2>
        {trash === undefined ? (
          <p className="muted">Cargando…</p>
        ) : trash.length === 0 ? (
          <p className="muted">La papelera está vacía.</p>
        ) : (
          <ul className="trash-list">
            {trash.map((character) => (
              <li key={character.id} className="trash-item">
                <div>
                  <strong>{character.name}</strong>
                  <p className="muted">
                    {characterSubtitle(character)} · Reglas {character.edition}
                  </p>
                </div>
                <div className="sheet-actions">
                  <button type="button" className="button" onClick={() => void restoreFromTrash(character.id)}>
                    Restaurar
                  </button>
                  <button
                    type="button"
                    className="button button-danger"
                    onClick={() => void handleDeleteForever(character)}
                  >
                    Borrar para siempre
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ContentPacksPanel />

      <InstallPanel />

      <BackupPanel />

      <div className="panel">
        <h2>Créditos y licencias</h2>
        <p>
          Grimorio es una herramienta personal, gratuita y no oficial, compatible con quinta edición. No está afiliada
          ni respaldada por Wizards of the Coast.
        </p>
        <p className="muted">
          This work includes material from the System Reference Document 5.1 ("SRD 5.1") and the System Reference
          Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD
          5.1 and SRD 5.2.1 are licensed under the Creative Commons Attribution 4.0 International License, available at
          https://creativecommons.org/licenses/by/4.0/legalcode.
        </p>
        <p className="muted">
          Esta obra incluye materiales extraídos del Documento de referencia del sistema 5.1 (“SRD 5.1”) de Wizards of
          the Coast LLC, que está disponible en https://dnd.wizards.com/es/resources/systems-reference-document. El SRD
          5.1 tiene la licencia Creative Commons Atribución/Reconocimiento 4.0 Licencia Pública Internacional, que está
          disponible en https://creativecommons.org/licenses/by/4.0/legalcode.es.
        </p>
        <p className="muted">
          Los hechizos de 2014 usan el texto oficial del SRD 5.1 en español. Los de 2024 son una traducción al español
          del SRD 5.2.1 hecha para Grimorio (obra modificada: traducida). Los datos de nivel, escuela y clases se
          tomaron del proyecto 5e-bits/5e-database (licencia MIT).
        </p>
      </div>
    </section>
  );
}
