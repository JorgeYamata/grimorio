// Icono del dado de Grimorio: un d4 de piedra preciosa aqua con filigrana de plata
// (imagen generada por Jorge en Gemini, recortada sobre fondo transparente).
// `large` usa la versión de 256 px (botón flotante); si no, la de 96 px (botones de tirada).
export function D4Icon({
  size = 24,
  large = false,
  className,
}: {
  size?: number | string;
  large?: boolean;
  className?: string;
}) {
  const src = `${import.meta.env.BASE_URL}arte/dado-d4-${large ? 256 : 96}.webp`;
  return (
    <img
      className={className}
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{ width: size, height: size }}
    />
  );
}
