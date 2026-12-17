import { useState } from "react";
import { setTableCallLink } from "../../../cloud/tablesApi";
import { callLinkLabel, cleanCallLink, type GameTable } from "../../../models/gameTable";

interface CallPanelProps {
  table: GameTable;
  isDm: boolean;
  reload: () => void;
}

// La videollamada va por fuera (WhatsApp, Meet…): el DM pega el enlace y todos entran con un toque.
export default function CallPanel({ table, isDm, reload }: CallPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(table.call_link ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const link = table.call_link;

  async function save(value: string | null) {
    setBusy(true);
    setError("");
    try {
      await setTableCallLink(table.id, value);
      setEditing(false);
      reload();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? `${saveError.message} (si dice que no existe "call_link", falta correr supabase/distancia.sql)`
          : "No se pudo guardar.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSave() {
    const clean = cleanCallLink(draft);
    if (!clean) return setError("Pega un enlace que empiece con https://, como el de una llamada de WhatsApp.");
    void save(clean);
  }

  if (!isDm && !link) return null; // al jugador no le estorba mientras el DM no ponga la llamada

  return (
    <div className="panel call-panel">
      <div className="section-header">
        <h2>Llamada de la partida</h2>
        {isDm && !editing && (
          <button
            type="button"
            className="button small"
            onClick={() => {
              setDraft(link ?? "");
              setEditing(true);
            }}
          >
            {link ? "Cambiar" : "Poner enlace"}
          </button>
        )}
      </div>

      {link && !editing && (
        <>
          <a className="button button-primary call-button" href={link} target="_blank" rel="noopener noreferrer">
            Unirse a la llamada
          </a>
          <p className="hint">
            Se abre en {callLinkLabel(link)}. Deja Grimorio abierto en otra pestaña para tirar dados y ver tu hoja.
          </p>
        </>
      )}

      {isDm && !link && !editing && (
        <p className="muted">
          Todavía no hay llamada. Crea un enlace en WhatsApp (Llamadas → Crear enlace de llamada → Copiar) y pégalo
          aquí: a tus jugadores les sale un botón para entrar.
        </p>
      )}

      {isDm && editing && (
        <div className="form">
          <label className="field">
            <span>Enlace de la llamada</span>
            <input
              value={draft}
              type="url"
              inputMode="url"
              placeholder="https://call.whatsapp.com/video/…"
              maxLength={300}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div className="form-actions">
            <button type="button" className="button button-primary" disabled={busy} onClick={handleSave}>
              Guardar
            </button>
            {link && (
              <button type="button" className="button button-danger" disabled={busy} onClick={() => void save(null)}>
                Quitar
              </button>
            )}
            <button type="button" className="button" disabled={busy} onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
          <p className="hint">Sirve cualquier enlace de llamada: WhatsApp, Google Meet, Discord o Zoom.</p>
        </div>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
