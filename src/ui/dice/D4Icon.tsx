import { useId } from "react";

// Icono del dado de Grimorio: un d4 (tetraedro) de cristal aqua.
// Se dibuja con tres caras de distinto brillo para que se vea en volumen.
export function D4Icon({
  size = 24,
  showNumber = false,
  className,
}: {
  size?: number | string;
  showNumber?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`d4l-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d8fff8" />
          <stop offset="1" stopColor="#6fe3d2" />
        </linearGradient>
        <linearGradient id={`d4r-${id}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fe3d2" />
          <stop offset="1" stopColor="#2aa597" />
        </linearGradient>
        <linearGradient id={`d4b-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f8a7e" />
          <stop offset="1" stopColor="#0f4f4a" />
        </linearGradient>
      </defs>
      {/* cara izquierda, cara derecha y cara de abajo */}
      <path d="M12 1.8 2.2 19.6 12 15.2Z" fill={`url(#d4l-${id})`} />
      <path d="M12 1.8 12 15.2 21.8 19.6Z" fill={`url(#d4r-${id})`} />
      <path d="M2.2 19.6 12 15.2 21.8 19.6 12 22.4Z" fill={`url(#d4b-${id})`} />
      {/* aristas con brillo */}
      <path
        d="M12 1.8 2.2 19.6 12 22.4 21.8 19.6Z M12 1.8 12 15.2 M2.2 19.6 12 15.2 21.8 19.6"
        fill="none"
        stroke="#eafffb"
        strokeWidth="0.9"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.9"
      />
      {showNumber && (
        <text
          x="14.6"
          y="12.9"
          fontSize="5.2"
          fontWeight="800"
          fontFamily="Red Hat Display, system-ui, sans-serif"
          fill="#06292a"
          textAnchor="middle"
        >
          4
        </text>
      )}
    </svg>
  );
}
