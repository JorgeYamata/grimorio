import { useEffect, useState } from "react";
import { isAppleMobile, isInstalledApp } from "./connection";

// Evento que Chrome, Edge y Brave (Android y computadora) lanzan cuando la app se puede instalar.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallPanel() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalledApp);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault(); // guardamos el evento para lanzarlo con nuestro botón
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  }

  return (
    <div className="panel">
      <h2>Instalar Grimorio</h2>
      {installed ? (
        <p>✓ Estás usando Grimorio como app instalada.</p>
      ) : installEvent ? (
        <>
          <p className="hint">Agrega Grimorio a tu pantalla de inicio: se abre como app y funciona sin internet.</p>
          <button type="button" className="button button-primary" onClick={() => void install()}>
            Instalar
          </button>
        </>
      ) : isAppleMobile() ? (
        <p className="hint">
          En iPhone o iPad: abre Grimorio en Safari, toca el botón Compartir (el cuadro con flecha) y elige
          "Agregar a pantalla de inicio".
        </p>
      ) : (
        <p className="hint">
          Si tu navegador lo permite, verás un ícono de instalar en la barra de direcciones o la opción "Instalar
          app" en su menú. En el teléfono, abre el menú (⋮) y elige "Agregar a pantalla de inicio" o "Instalar".
        </p>
      )}
      <p className="hint">
        Aunque no la instales, después de abrirla una vez con internet, Grimorio también funciona sin conexión en
        este navegador.
      </p>
    </div>
  );
}
