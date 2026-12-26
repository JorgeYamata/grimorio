import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link } from "react-router";
import { findClass } from "../../content/characterOptions";
import { deleteOwnSubclass, listOwnSubclasses } from "../../db/subclassRepository";
import type { CustomSubclass } from "../../models/subclass";
import SubclassWizard, { SubclassPreview } from "../subclasses/SubclassWizard";

// "Mis subclases": las que el jugador crea con el asistente. Salen en el menú de subclases de su clase.
export default function SubclassesPage() {
  const subclasses = useLiveQuery(listOwnSubclasses, []);
  const [editing, setEditing] = useState<CustomSubclass | "new" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function handleDelete(subclass: CustomSubclass) {
    if (
      !window.confirm(`¿Eliminar "${subclass.name}"? Los personajes que la tengan conservan el nombre, sin sus rasgos.`)
    ) {
      return;
    }
    await deleteOwnSubclass(subclass.id);
    setMessage(`"${subclass.name}" eliminada.`);
  }

  return (
    <section>
      <div className="page-title">
        <h1>Mis subclases</h1>
        <div className="page-title-actions">
          <Link to="/catalogo" className="button">
            Catálogo
          </Link>
          {!editing && (
            <button type="button" className="button button-primary" onClick={() => setEditing("new")}>
              + Crear subclase
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <SubclassWizard
          key={editing === "new" ? "new" : editing.id}
          subclass={editing === "new" ? undefined : editing}
          onDone={(saved) => {
            setEditing(null);
            if (saved) {
              setMessage(
                `"${saved.name}" guardada. Ya sale en el menú de subclases de ${findClass(saved.edition, saved.classId)?.name ?? "su clase"}.`,
              );
              setOpen(saved.id);
            }
          }}
        />
      ) : (
        <>
          {message && <p className="level-up-banner">{message}</p>}
          {subclasses && subclasses.length === 0 ? (
            <div className="panel">
              <p>
                Aquí creas subclases paso a paso: eliges la clase, escribes sus rasgos por nivel y, de una lista, qué
                hace cada uno (competencias, bonos, daño extra, recursos con usos, hechizos siempre preparados…). Luego
                salen en el menú de subclases de tus personajes.
              </p>
              <button type="button" className="button button-primary" onClick={() => setEditing("new")}>
                Crear mi primera subclase
              </button>
            </div>
          ) : (
            <ul className="subclass-options">
              {(subclasses ?? []).map((subclass) => {
                const className = findClass(subclass.edition, subclass.classId)?.name ?? subclass.classId;
                const expanded = open === subclass.id;
                return (
                  <li key={subclass.id} className="subclass-option">
                    <button
                      type="button"
                      className="subclass-option-head"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : subclass.id)}
                    >
                      <span className="subclass-option-name">{subclass.name}</span>
                      <span className="item-tag">{className}</span>
                      <span className="item-tag">Reglas {subclass.edition}</span>
                    </button>
                    {expanded && (
                      <div className="subclass-detail">
                        <SubclassPreview draft={subclass} className={className} />
                        <div className="backup-actions">
                          <button type="button" className="button" onClick={() => setEditing(subclass)}>
                            Editar
                          </button>
                          <button
                            type="button"
                            className="button button-danger"
                            onClick={() => void handleDelete(subclass)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="hint">
            Se guardan en tu cuenta. Si eres DM, puedes compartirlas con tu mesa: en la mesa, "Paquetes de la mesa" →
            "Mis subclases".
          </p>
        </>
      )}
    </section>
  );
}
