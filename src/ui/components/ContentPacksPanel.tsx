import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link } from "react-router";
import { OWN_SUBCLASS_PACK } from "../../models/subclass";
import {
  packTemplateCsv,
  packContents,
  packTemplateJson,
  parsePackCsv,
  parsePackJson,
  type ParsedPack,
} from "../../content/packs/packFormat";
import { db } from "../../db/database";
import { EFFECT_HELP } from "../../content/packs/packFeats";
import { sheetTemplateFeats, sheetTemplateItems, sheetTemplateSubclasses } from "../../content/packs/packSheets";
import { ITEM_HELP } from "../../content/packs/packItems";
import { countCharactersUsingPack, importPack, installedPacks, removePack } from "../../db/packRepository";
import type { Edition } from "../../models/character";
import { downloadText } from "../download";

// Ajustes → Paquetes de contenido: importar hechizos de tus libros desde un archivo privado.
export default function ContentPacksPanel() {
  const spells = useLiveQuery(() => db.spells.toArray(), []);
  const subclasses = useLiveQuery(() => db.subclasses.toArray(), []);
  const feats = useLiveQuery(() => db.feats.toArray(), []);
  const items = useLiveQuery(() => db.items.toArray(), []);
  const packs = installedPacks(spells ?? [], subclasses ?? [], feats ?? [], items ?? []);
  const [csv, setCsv] = useState<{ content: string; fileName: string } | null>(null);
  const [csvName, setCsvName] = useState("");
  const [csvEdition, setCsvEdition] = useState<Edition>("2024");
  const [parsed, setParsed] = useState<ParsedPack | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fileKey, setFileKey] = useState(0);

  function reset() {
    setCsv(null);
    setParsed(null);
    setFileKey((key) => key + 1);
  }

  async function handleFile(file: File | undefined) {
    setError("");
    setMessage("");
    setParsed(null);
    setCsv(null);
    if (!file) return;
    const content = await file.text();
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        setParsed(parsePackJson(content));
      } else {
        setCsv({ content, fileName: file.name });
        setCsvName(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : "No se pudo leer el archivo.");
    }
  }

  function readCsv() {
    if (!csv) return;
    setError("");
    try {
      setParsed(parsePackCsv(csv.content, csvName, csvEdition));
    } catch (csvError) {
      setError(csvError instanceof Error ? csvError.message : "No se pudo leer la hoja.");
    }
  }

  async function handleImport() {
    if (!parsed) return;
    try {
      const replacing = packs.some((pack) => pack.slug === parsed.slug);
      const result = await importPack(parsed);
      const removed = result.removed + result.subclassesRemoved + result.featsRemoved + result.itemsRemoved;
      setMessage(
        `${replacing ? "Paquete actualizado" : "Paquete importado"}: ${packContents(result.added, result.subclassesAdded, result.featsAdded, result.itemsAdded)}${removed > 0 ? `, ${removed} quitados` : ""}.`,
      );
      reset();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "No se pudo importar.");
    }
  }

  async function handleRemove(slug: string, name: string) {
    const used = await countCharactersUsingPack(slug);
    const warning = used > 0 ? ` ${used} personaje(s) tienen hechizos de este paquete y los perderán de su lista.` : "";
    if (!window.confirm(`¿Quitar el paquete «${name}»?${warning}`)) return;
    const removed = await removePack(slug);
    setMessage(
      `Paquete quitado (${packContents(removed.spells, removed.subclasses, removed.feats, removed.items)}). Las dotes y objetos que ya tenían tus personajes se quedan.`,
    );
  }

  return (
    <div className="panel">
      <h2>Paquetes de contenido</h2>
      <p className="hint">
        Carga hechizos, subclases, dotes y objetos de tus libros desde un archivo tuyo: hojas de cálculo (Excel o Google
        Sheets guardadas como CSV, una por tipo) o un JSON con todo junto. Quedan solo en tu cuenta y en tus
        dispositivos; no se publican en la app. Si importas una hoja con el nombre de un paquete que ya tienes, solo se
        reemplaza ese tipo (por ejemplo, la hoja de dotes no borra sus hechizos).
      </p>

      <div className="sheet-actions pack-templates">
        <button
          type="button"
          className="button small"
          onClick={() => downloadText("plantilla-hechizos.csv", packTemplateCsv(), "text/csv")}
        >
          Hoja de hechizos
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => downloadText("plantilla-subclases.csv", sheetTemplateSubclasses(), "text/csv")}
        >
          Hoja de subclases
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => downloadText("plantilla-dotes.csv", sheetTemplateFeats(), "text/csv")}
        >
          Hoja de dotes
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => downloadText("plantilla-objetos.csv", sheetTemplateItems(), "text/csv")}
        >
          Hoja de objetos
        </button>
        <button
          type="button"
          className="button small"
          onClick={() => downloadText("plantilla-paquete.json", packTemplateJson(), "application/json")}
        >
          Plantilla JSON
        </button>
      </div>

      <label className="field">
        <span>Archivo del paquete (.csv o .json)</span>
        <input
          key={fileKey}
          type="file"
          accept=".csv,.json,text/csv,application/json"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </label>

      {csv && !parsed && (
        <div className="edit-grid">
          <label className="field">
            <span>Nombre del paquete</span>
            <input value={csvName} onChange={(event) => setCsvName(event.target.value)} />
          </label>
          <label className="field">
            <span>Reglas (si una fila no dice su edición)</span>
            <select value={csvEdition} onChange={(event) => setCsvEdition(event.target.value as Edition)}>
              <option value="2024">2024</option>
              <option value="2014">2014</option>
            </select>
          </label>
          <button type="button" className="button" onClick={readCsv}>
            Revisar hoja
          </button>
        </div>
      )}

      {parsed && (
        <div className="pack-preview">
          <p>
            <strong>{parsed.name}</strong>:{" "}
            {packContents(parsed.spells.length, parsed.subclasses.length, parsed.feats.length, parsed.items.length)}{" "}
            listos
            {parsed.errors.length > 0 && `, ${parsed.errors.length} con errores (no se importan)`}.
          </p>
          {parsed.errors.length > 0 && (
            <ul className="pack-errors">
              {parsed.errors.slice(0, 20).map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
              {parsed.errors.length > 20 && <li>… y {parsed.errors.length - 20} más.</li>}
            </ul>
          )}
          <div className="sheet-actions">
            <button
              type="button"
              className="button button-primary"
              disabled={
                parsed.spells.length + parsed.subclasses.length + parsed.feats.length + parsed.items.length === 0
              }
              onClick={() => void handleImport()}
            >
              {packs.some((pack) => pack.slug === parsed.slug) ? "Actualizar paquete" : "Importar"}
            </button>
            <button type="button" className="button" onClick={reset}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {error && <p className="field-error">{error}</p>}
      {message && <p className="hint">{message}</p>}

      {packs.length > 0 && (
        <ul className="pack-list">
          {packs.map((pack) => (
            <li key={pack.slug}>
              <div>
                <strong>{pack.name}</strong>
                <p className="muted">
                  {packContents(pack.spellCount, pack.subclassCount, pack.featCount, pack.itemCount)} · reglas{" "}
                  {pack.editions.sort().join(" y ")}
                </p>
              </div>
              {pack.slug === OWN_SUBCLASS_PACK.slug ? (
                <Link to="/subclases" className="button small">
                  Editar
                </Link>
              ) : (
                <button
                  type="button"
                  className="button small button-danger"
                  onClick={() => void handleRemove(pack.slug, pack.name)}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="hint">
        Para actualizar un paquete, vuelve a importarlo con el mismo nombre. Los hechizos aparecen en el buscador de
        cada personaje (según su edición) y en el Catálogo; las subclases, en el menú de subclases de su clase; las
        dotes, en el catálogo de la pestaña Dotes; los objetos, en Inventario. Todo con sus efectos listos.
      </p>
      <details className="feat-text">
        <summary>Efectos y usos en las hojas de cálculo</summary>
        <p className="hint">
          En la columna "efectos" (y "usos" en objetos) escribe cada uno separado por punto y coma, con campo=valor. Las
          palabras con espacios van entre comillas o con guion bajo. Los campos son los mismos del JSON.
        </p>
        <ul>
          <li>ataque_poderoso ataque=-5 dano=10 armas=pesadas; pg_por_nivel valor=2</li>
          <li>ventaja en=pruebas habilidad=sigilo; resistencia dano=fuego</li>
          <li>&quot;Bola de fuego&quot; dados=8d6 por_carga=1d6 tipo_dano=fuego salvacion=DES cd=15 mitad=sí</li>
        </ul>
      </details>
      <details className="feat-text">
        <summary>Cómo escribir objetos en el JSON</summary>
        <ul>
          {ITEM_HELP.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
      <details className="feat-text">
        <summary>Efectos que puede llevar una dote u objeto en el JSON</summary>
        <ul>
          {EFFECT_HELP.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
