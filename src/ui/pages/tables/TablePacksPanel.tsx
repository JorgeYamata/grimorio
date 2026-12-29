import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import {
  listTablePacks,
  refreshSharedPacks,
  removeTablePack,
  shareTablePack,
  type TablePackSummary,
} from "../../../cloud/tablePacksApi";
import { db } from "../../../db/database";
import { installedPacks } from "../../../db/packRepository";
import { packContents } from "../../../content/packs/packFormat";

interface TablePacksPanelProps {
  tableId: string;
  isDm: boolean;
}

// El DM comparte en la mesa los paquetes que tiene instalados; los jugadores los ven en su buscador de
// hechizos y en el menú de subclases mientras estén en la mesa.
export default function TablePacksPanel({ tableId, isDm }: TablePacksPanelProps) {
  return isDm ? <DmPacks tableId={tableId} /> : <PlayerPacks tableId={tableId} />;
}

function DmPacks({ tableId }: { tableId: string }) {
  const spells = useLiveQuery(() => db.spells.toArray(), []);
  const subclasses = useLiveQuery(() => db.subclasses.toArray(), []);
  const feats = useLiveQuery(() => db.feats.toArray(), []);
  const items = useLiveQuery(() => db.items.toArray(), []);
  const mine = installedPacks(spells ?? [], subclasses ?? [], feats ?? [], items ?? []);
  const [shared, setShared] = useState<TablePackSummary[] | null>(null);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    listTablePacks(tableId)
      .then(setShared)
      .catch((error: unknown) => {
        setShared([]);
        setMessage(error instanceof Error ? error.message : "No se pudieron cargar los paquetes.");
      });
  }, [tableId]);

  useEffect(load, [load]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await action());
      load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo.");
    } finally {
      setBusy(false);
    }
  }

  const sharedSlugs = new Set((shared ?? []).map((pack) => pack.slug));
  const selected = choice || mine.find((pack) => !sharedSlugs.has(pack.slug))?.slug || mine[0]?.slug || "";

  return (
    <div className="panel">
      <h2>Paquetes de la mesa</h2>
      <p className="hint">
        Comparte un paquete que tengas instalado y tus jugadores verán sus hechizos en el buscador, sus subclases en el
        menú de subclases y sus dotes en el catálogo de dotes y sus objetos en el inventario, mientras estén en esta
        mesa. Es tu contenido: compártelo solo con tu grupo.
      </p>

      {shared === null ? (
        <p className="muted">Cargando…</p>
      ) : shared.length === 0 ? (
        <p className="muted">Todavía no compartes ningún paquete en esta mesa.</p>
      ) : (
        <ul className="pack-list">
          {shared.map((pack) => {
            const installed = mine.some((own) => own.slug === pack.slug);
            return (
              <li key={pack.slug}>
                <div>
                  <strong>{pack.name}</strong>
                  <p className="muted">
                    {packContents(pack.spellCount, pack.subclassCount, pack.featCount, pack.itemCount)} · compartido el{" "}
                    {new Date(pack.updatedAt).toLocaleDateString("es-MX")}
                  </p>
                </div>
                <div className="backup-actions">
                  {installed && (
                    <button
                      type="button"
                      className="button small"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          const updated = await shareTablePack(tableId, pack.slug);
                          return `Actualizado en la mesa: ${packContents(updated.spellCount, updated.subclassCount, updated.featCount, updated.itemCount)}.`;
                        })
                      }
                    >
                      Actualizar
                    </button>
                  )}
                  <button
                    type="button"
                    className="button small button-danger"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`¿Dejar de compartir "${pack.name}"? Tus jugadores ya no lo verán.`)) return;
                      void run(async () => {
                        await removeTablePack(tableId, pack.slug);
                        return "Paquete quitado de la mesa.";
                      });
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {mine.length === 0 ? (
        <p className="hint">
          No tienes paquetes instalados. Impórtalos en Ajustes → Paquetes de contenido y luego compártelos aquí.
        </p>
      ) : (
        <div className="spell-search">
          <select value={selected} aria-label="Paquete" onChange={(event) => setChoice(event.target.value)}>
            {mine.map((pack) => (
              <option key={pack.slug} value={pack.slug}>
                {pack.name} ({packContents(pack.spellCount, pack.subclassCount, pack.featCount, pack.itemCount)})
                {sharedSlugs.has(pack.slug) ? " · ya compartido" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button button-primary"
            disabled={busy || !selected}
            onClick={() =>
              void run(async () => {
                const done = await shareTablePack(tableId, selected);
                return `"${done.name}" compartido: ${packContents(done.spellCount, done.subclassCount, done.featCount, done.itemCount)}.`;
              })
            }
          >
            {sharedSlugs.has(selected) ? "Volver a compartir" : "Compartir con la mesa"}
          </button>
        </div>
      )}
      {message && <p className="hint">{message}</p>}
    </div>
  );
}

function PlayerPacks({ tableId }: { tableId: string }) {
  const packs = useLiveQuery(() => db.sharedPacks.where("tableId").equals(tableId).toArray(), [tableId]);

  // Al entrar a la mesa se baja lo más reciente (por si el DM acaba de compartir algo).
  useEffect(() => {
    refreshSharedPacks().catch(() => undefined);
  }, [tableId]);

  if (!packs || packs.length === 0) return null;
  return (
    <div className="panel">
      <h2>Paquetes de la mesa</h2>
      <ul className="pack-list">
        {packs.map((pack) => (
          <li key={pack.key}>
            <div>
              <strong>{pack.name}</strong>
              <p className="muted">
                {packContents(
                  pack.spells.length,
                  pack.subclasses.length,
                  (pack.feats ?? []).length,
                  (pack.items ?? []).length,
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="hint">
        Tu DM compartió este contenido: sus hechizos salen en tu buscador y sus subclases en el menú de subclases
        mientras estés en esta mesa.
      </p>
    </div>
  );
}
