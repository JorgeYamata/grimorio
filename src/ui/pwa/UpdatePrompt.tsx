import { useRegisterSW } from "virtual:pwa-register/react";

// Avisos del "service worker", el programa que guarda la app en el dispositivo para usarla sin internet.
export default function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!offlineReady && !needRefresh) return null;

  return (
    <div className="pwa-toast" role="status">
      {needRefresh ? (
        <>
          <p>Hay una versión nueva de Grimorio.</p>
          <div className="pwa-toast-actions">
            <button type="button" className="button button-primary" onClick={() => void updateServiceWorker(true)}>
              Actualizar
            </button>
            <button type="button" className="button" onClick={() => setNeedRefresh(false)}>
              Después
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Listo: Grimorio ya funciona sin internet en este dispositivo.</p>
          <div className="pwa-toast-actions">
            <button type="button" className="button" onClick={() => setOfflineReady(false)}>
              Entendido
            </button>
          </div>
        </>
      )}
    </div>
  );
}
