import type { ReactNode } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../../cloud/cloudSync";
import { useOnlineStatus } from "../../pwa/connection";

// Las mesas viven en la nube: hace falta internet y una sesión iniciada.
export default function CloudGate({ children }: { children: ReactNode }) {
  const cloud = useCloudState();
  const online = useOnlineStatus();

  if (cloud.status === "disabled") {
    return <Notice>La nube no está configurada en esta versión, así que las mesas no están disponibles.</Notice>;
  }
  if (!cloud.userId) {
    return (
      <Notice>
        Para crear o unirte a una mesa, primero inicia sesión en <Link to="/ajustes">Ajustes → Cuenta y nube</Link>.
      </Notice>
    );
  }
  if (!online) {
    return <Notice>Las mesas necesitan internet. Tus personajes siguen funcionando sin conexión.</Notice>;
  }
  return <>{children}</>;
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <section>
      <h1>Mesas</h1>
      <div className="panel placeholder">
        <p>{children}</p>
      </div>
    </section>
  );
}
