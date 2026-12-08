// Descarga datos como archivo .json. El navegador lo guarda en tu carpeta de Descargas
// (en el teléfono, puede preguntarte dónde guardarlo).
export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Se libera la memoria un momento después, cuando la descarga ya empezó.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Descarga texto tal cual (plantillas .csv o .json).
export function downloadText(fileName: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
