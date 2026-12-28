import { useEffect, useRef, useState } from "react";
import { criticalKind } from "../../rules/dice";
import { useDice3dEnabled } from "../dice3d/settings";
import { useDice } from "./diceStore";

type Kind = "critical" | "fumble";

// Las chispas del crítico salen en círculo; cada una con su ángulo y distancia.
const SPARKS = Array.from({ length: 16 }, (_, index) => ({
  angle: (360 / 16) * index + (index % 2 ? 8 : -8),
  distance: 120 + (index % 3) * 45,
  delay: (index % 4) * 40,
}));

// Efecto a pantalla completa cuando TU d20 saca 20 natural (crítico; 19 o 18 con Crítico mejorado) o 1 natural (pifia).
// Espera a que termine la animación del dado para no adelantar el resultado.
export default function CritEffect() {
  const dice = useDice();
  const dice3d = useDice3dEnabled();
  const [shown, setShown] = useState<{ id: string; kind: Kind; natural: number } | null>(null);
  const lastId = useRef<string | null>(dice.current?.id ?? null); // no repetir al abrir la app

  const current = dice.current;
  useEffect(() => {
    if (!current || current.id === lastId.current || !current.mine) return;
    lastId.current = current.id;
    const kind = criticalKind(current.result, current.critOn);
    if (!kind) return;
    const wait = dice3d ? 1500 : 900; // lo que tarda en "caer" el dado
    const start = setTimeout(() => {
      setShown({ id: current.id, kind, natural: current.result.natural ?? 20 });
      if ("vibrate" in navigator) navigator.vibrate(kind === "critical" ? [60, 40, 60, 40, 120] : [300]);
    }, wait);
    const end = setTimeout(() => setShown(null), wait + 2400);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [current, dice3d]);

  // La pifia sacude la pantalla un momento.
  useEffect(() => {
    if (shown?.kind !== "fumble") return;
    document.documentElement.classList.add("screen-shake");
    const timer = setTimeout(() => document.documentElement.classList.remove("screen-shake"), 600);
    return () => {
      clearTimeout(timer);
      document.documentElement.classList.remove("screen-shake");
    };
  }, [shown]);

  if (!shown) return null;
  return <CritOverlay key={shown.id} kind={shown.kind} natural={shown.natural} />;
}

export function CritOverlay({ kind, natural = 20 }: { kind: Kind; natural?: number }) {
  if (kind === "critical") {
    return (
      <div className="crit-effect crit-critical" role="status" aria-live="polite">
        <div className="crit-rays" />
        <div className="crit-glow" />
        {SPARKS.map((spark, index) => (
          <span
            key={index}
            className="crit-spark"
            style={
              {
                "--angle": `${spark.angle}deg`,
                "--distance": `${spark.distance}px`,
                animationDelay: `${spark.delay}ms`,
              } as React.CSSProperties
            }
          />
        ))}
        <p className="crit-text">¡Crítico!</p>
        <p className="crit-sub">{natural} natural</p>
      </div>
    );
  }

  return (
    <div className="crit-effect crit-fumble" role="status" aria-live="polite">
      <div className="fumble-vignette" />
      <svg className="fumble-crack" viewBox="0 0 400 200" aria-hidden="true">
        <path d="M0 96 L70 104 L110 86 L150 112 L196 92 L232 120 L270 94 L318 108 L360 90 L400 100" />
        <path d="M150 112 L138 150 L146 196" />
        <path d="M232 120 L252 160" />
        <path d="M110 86 L96 40 L104 0" />
        <path d="M318 108 L340 150" />
      </svg>
      <p className="crit-text">Pifia</p>
      <p className="crit-sub">1 natural</p>
    </div>
  );
}
