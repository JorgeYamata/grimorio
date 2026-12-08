// Reduce una imagen subida a un retrato cuadrado pequeño (recorte al centro) para guardarlo en el personaje.
// Así pesa unos pocos KB y viaja bien en la sincronización.
export const PORTRAIT_SIZE = 256;

export async function imageFileToPortrait(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Elige un archivo de imagen (JPG, PNG o WebP).");
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("No se pudo abrir la imagen."));
      element.src = url;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = PORTRAIT_SIZE;
    canvas.height = PORTRAIT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Tu navegador no puede procesar imágenes.");
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PORTRAIT_SIZE,
      PORTRAIT_SIZE,
    );
    const webp = canvas.toDataURL("image/webp", 0.82);
    // Safari viejo no sabe hacer WebP y devuelve PNG (más pesado): en ese caso, JPEG.
    return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
