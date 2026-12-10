import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router";
import { exportCharacter } from "../../db/backupRepository";
import { duplicateCharacter, getCharacter, moveToTrash, updateCharacter } from "../../db/characterRepository";
import { backupFileName } from "../../models/backup";
import type { Character } from "../../models/character";
import { setDiceContext } from "../dice/diceStore";
import { downloadJson } from "../download";
import Portrait from "../components/Portrait";
import { characterSubtitle } from "../labels";
import { imageFileToPortrait } from "../portraitImage";

const tabs = [
  { to: "resumen", label: "Resumen" },
  { to: "combate", label: "Combate" },
  { to: "datos", label: "Datos" },
  { to: "atributos", label: "Atributos" },
  { to: "dotes", label: "Rasgos" },
  { to: "inventario", label: "Inventario" },
  { to: "hechizos", label: "Hechizos" },
  { to: "progreso", label: "Progreso" },
  { to: "notas", label: "Notas" },
];

export default function CharacterSheetPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [portraitError, setPortraitError] = useState("");

  // undefined = todavía cargando; null = no existe.
  const character = useLiveQuery(async () => (id ? ((await getCharacter(id)) ?? null) : null), [id]);

  // Mientras ves esta hoja, los dados de la bandeja tiran como este personaje.
  useEffect(() => {
    setDiceContext({ character: character ?? null, table: null, secret: false });
    return () => setDiceContext({ character: null });
  }, [character]);

  // En el teléfono las pestañas se desplazan: la activa se centra para que no quede cortada.
  const tabBar = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    tabBar.current?.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname, character?.id]);

  async function handleDuplicate(target: Character) {
    const copy = await duplicateCharacter(target.id);
    navigate(`/personaje/${copy.id}`);
  }

  async function handleExport(target: Character) {
    const file = await exportCharacter(target.id);
    downloadJson(backupFileName("character", file.exportedAt, target.name), file);
  }

  async function handlePortrait(target: Character, file: File | undefined) {
    setPortraitError("");
    if (!file) return;
    try {
      await updateCharacter(target.id, { portrait: await imageFileToPortrait(file) });
    } catch (error) {
      setPortraitError(error instanceof Error ? error.message : "No se pudo guardar el retrato.");
    }
  }

  async function handleTrash(target: Character) {
    const confirmed = window.confirm(
      `¿Mover a "${target.name}" a la papelera? No se borra para siempre; podrás restaurarlo desde Ajustes.`,
    );
    if (!confirmed) return;
    await moveToTrash(target.id);
    navigate("/");
  }

  if (character === undefined) {
    return <p className="muted">Cargando personaje…</p>;
  }

  if (character === null || character.deletedAt !== null) {
    return (
      <section className="panel placeholder">
        <h2>Personaje no encontrado</h2>
        <Link to="/" className="button">
          Volver a la lista
        </Link>
      </section>
    );
  }

  return (
    <section className="sheet">
      <header className="sheet-header">
        <div className="sheet-identity">
          <label className="portrait-picker" title="Cambiar retrato">
            <Portrait character={character} size="large" />
            <span className="portrait-edit">Cambiar</span>
            <input
              type="file"
              accept="image/*"
              className="visually-hidden"
              aria-label="Cambiar retrato"
              onChange={(event) => {
                void handlePortrait(character, event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <div>
            <h1>{character.name}</h1>
            <p>{characterSubtitle(character)}</p>
            {character.portrait && (
              <button
                type="button"
                className="link-button portrait-remove"
                onClick={() => void updateCharacter(character.id, { portrait: null })}
              >
                Quitar retrato
              </button>
            )}
            {portraitError && <p className="field-error">{portraitError}</p>}
          </div>
        </div>
        <div className="sheet-header-side">
          <span className={`edition-badge edition-${character.edition}`}>Reglas {character.edition}</span>
          <details className="sheet-menu">
            <summary className="button" aria-label="Más acciones">
              ⋯
            </summary>
            <div
              className="sheet-menu-list"
              onClick={(event) => {
                // Al elegir una acción, el menú se cierra.
                if ((event.target as HTMLElement).closest("button"))
                  event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              <button type="button" onClick={() => void handleExport(character)}>
                Exportar copia
              </button>
              <button type="button" onClick={() => void handleDuplicate(character)}>
                Duplicar
              </button>
              <button type="button" className="danger" onClick={() => void handleTrash(character)}>
                Mover a la papelera
              </button>
            </div>
          </details>
        </div>
      </header>

      <nav className="sheet-tabs" ref={tabBar}>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to}>
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <div className="sheet-content">
        <Outlet context={character} />
      </div>
    </section>
  );
}
