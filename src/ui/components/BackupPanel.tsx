import { useEffect, useState } from "react";
import {
  exportEverything,
  importBackup,
  previewImport,
  type ConflictMode,
  type ImportPreviewEntry,
  type ImportResult,
} from "../../db/backupRepository";
import { backupFileName, parseBackupFile, type ParsedBackup } from "../../models/backup";
import { downloadJson } from "../download";
import { characterSubtitle } from "../labels";

const conflictLabels: Record<ConflictMode, string> = {
  skip: "Omitirlos (conservar los míos)",
  replace: "Reemplazar los míos con los del archivo",
  copy: "Importarlos como copia",
};

export default function BackupPanel() {
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [preview, setPreview] = useState<ImportPreviewEntry[]>([]);
  const [mode, setMode] = useState<ConflictMode>("skip");
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileKey, setFileKey] = useState(0); // cambiarlo limpia el selector de archivo

  async function handleExportAll() {
    setError("");
    try {
      const file = await exportEverything();
      downloadJson(backupFileName("backup", file.exportedAt), file);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "No se pudo exportar.");
    }
  }

  async function handleFile(file: File | undefined) {
    setError("");
    setResult(null);
    setParsed(null);
    setPreview([]);
    if (!file) return;
    try {
      const data = parseBackupFile(await file.text());
      setParsed(data);
      setPreview(await previewImport(data));
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : "No se pudo leer el archivo.");
    }
  }

  async function handleImport() {
    if (!parsed) return;
    setBusy(true);
    try {
      setResult(await importBackup(parsed, mode));
      setParsed(null);
      setPreview([]);
      setFileKey((key) => key + 1);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "No se pudo importar.");
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setParsed(null);
    setPreview([]);
    setError("");
    setFileKey((key) => key + 1);
  }

  const conflicts = preview.filter((entry) => entry.status === "exists").length;

  return (
    <div className="panel">
      <h2>Copias de seguridad</h2>
      <p className="hint">
        Tus personajes viven solo en este navegador. Si borras los datos del navegador o cambias de dispositivo, se
        pierden. Exporta una copia de vez en cuando y guárdala en tu Drive, correo o USB.
      </p>

      <div className="backup-actions">
        <button type="button" className="button button-primary" onClick={() => void handleExportAll()}>
          Exportar todo
        </button>
        <label className="button file-button">
          Importar archivo…
          <input
            key={fileKey}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>
      </div>
      <p className="hint">
        "Exportar todo" incluye personajes (también los de la papelera) y tus hechizos personalizados. Para un solo
        personaje, usa el botón "Exportar" en su hoja.
      </p>

      {error && <p className="field-error">{error}</p>}

      {parsed && (
        <div className="import-preview">
          <h3>
            {parsed.kind === "backup" ? "Copia completa" : "Personaje"} del{" "}
            {new Date(parsed.exportedAt).toLocaleString("es-MX")}
          </h3>

          {preview.length === 0 ? (
            <p className="muted">El archivo no trae personajes.</p>
          ) : (
            <ul className="trash-list">
              {preview.map((entry) => (
                <li key={entry.character.id} className="trash-item">
                  <div>
                    <strong>{entry.character.name}</strong>
                    <p className="muted">
                      {characterSubtitle(entry.character)} · Reglas {entry.character.edition}
                      {entry.character.deletedAt !== null && " · en papelera"}
                    </p>
                  </div>
                  <span className={`item-tag ${entry.status === "exists" ? "tag-warning" : ""}`}>
                    {entry.status === "new"
                      ? "Nuevo"
                      : `Ya existe${entry.incomingIsNewer ? " (el del archivo es más reciente)" : " (el tuyo es igual o más reciente)"}`}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {parsed.spells.length > 0 && (
            <p className="hint">Incluye {parsed.spells.length} hechizo(s) personalizado(s).</p>
          )}

          {parsed.errors.length > 0 && (
            <div className="form-errors">
              <p>No se pudo leer esto (se omitirá):</p>
              <ul>
                {parsed.errors.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          {conflicts > 0 && (
            <label className="field">
              <span>
                {conflicts === 1 ? "1 personaje ya existe" : `${conflicts} personajes ya existen`} en este dispositivo.
                ¿Qué hago?
              </span>
              <select value={mode} onChange={(e) => setMode(e.target.value as ConflictMode)}>
                {(Object.keys(conflictLabels) as ConflictMode[]).map((option) => (
                  <option key={option} value={option}>
                    {conflictLabels[option]}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="form-actions">
            <button type="button" className="button" onClick={cancel}>
              Cancelar
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={busy || (preview.length === 0 && parsed.spells.length === 0)}
              onClick={() => void handleImport()}
            >
              {busy ? "Importando…" : "Importar"}
            </button>
          </div>
        </div>
      )}

      {result && <p className="level-up-banner">{describeResult(result)}</p>}

      <StoragePersistence />
    </div>
  );
}

function describeResult(result: ImportResult): string {
  const parts = [
    result.added && `${result.added} nuevo(s)`,
    result.replaced && `${result.replaced} reemplazado(s)`,
    result.copied && `${result.copied} copiado(s)`,
    result.skipped && `${result.skipped} omitido(s)`,
    result.spellsAdded && `${result.spellsAdded} hechizo(s) agregado(s)`,
    result.spellsReplaced && `${result.spellsReplaced} hechizo(s) reemplazado(s)`,
  ].filter(Boolean);
  return parts.length > 0 ? `Listo: ${parts.join(", ")}.` : "No había nada nuevo que importar.";
}

// Pide al navegador que no borre los datos de Grimorio cuando falte espacio.
function StoragePersistence() {
  const supported = typeof navigator !== "undefined" && "storage" in navigator && "persist" in navigator.storage;
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    if (!supported) return;
    void navigator.storage.persisted().then(setPersisted);
  }, [supported]);

  if (!supported) return null;

  return (
    <p className="hint">
      {persisted
        ? "✓ El navegador protege los datos de Grimorio: no los borrará solo para liberar espacio."
        : "El navegador podría borrar los datos si se queda sin espacio. "}
      {persisted === false && (
        <button
          type="button"
          className="button small"
          onClick={() => void navigator.storage.persist().then(setPersisted)}
        >
          Pedir que los proteja
        </button>
      )}
    </p>
  );
}
