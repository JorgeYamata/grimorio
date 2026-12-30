import { useEffect } from "react";

// Mantiene la pantalla encendida mientras el componente está en uso (por ejemplo, el DM en su mesa).
// Si el navegador no lo permite, no pasa nada. El sistema suelta el bloqueo al salir de la app,
// así que se vuelve a pedir al regresar.
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = () => {
      navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (cancelled) void sentinel.release();
          else lock = sentinel;
        })
        .catch(() => undefined); // sin permiso o con batería baja: se ignora
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };

    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [active]);
}
