// Achica y comprime la imagen de un mapa antes de subirla, para cuidar el espacio de la nube.
// Resultado: WebP con el lado más largo de `maxSide` píxeles como máximo.

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
}

export const MAP_UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // lo que acepta el almacenamiento "mapas"
export const MAP_SOURCE_MAX_BYTES = 40 * 1024 * 1024; // archivos más grandes ni se intentan

export function scaledSize(width: number, height: number, maxSide: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const ratio = maxSide / longest;
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

export async function compressMapImage(file: File, maxSide: number): Promise<CompressedImage> {
  if (!file.type.startsWith("image/")) throw new Error("Ese archivo no es una imagen. Usa un JPG, PNG o WebP.");
  if (file.size > MAP_SOURCE_MAX_BYTES) throw new Error("La imagen pesa más de 40 MB. Usa una más ligera.");

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("No se pudo abrir la imagen. Prueba con un JPG o PNG.");
  });
  const size = scaledSize(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Tu navegador no pudo preparar la imagen.");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();

  // Si queda muy pesada, se baja la calidad poco a poco.
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (blob && blob.type === "image/webp" && blob.size <= MAP_UPLOAD_MAX_BYTES) {
      return { blob, width: size.width, height: size.height };
    }
    if (blob && blob.type !== "image/webp") break; // el navegador no sabe hacer WebP: se prueba JPG
  }
  for (const quality of [0.82, 0.65, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAP_UPLOAD_MAX_BYTES) return { blob, width: size.width, height: size.height };
  }
  throw new Error("La imagen sigue pesando más de 5 MB después de comprimirla. Usa una más pequeña.");
}
