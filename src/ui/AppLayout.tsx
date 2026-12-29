import { useLiveQuery } from "dexie-react-hooks";
import { lazy, Suspense, useEffect } from "react";
import { setCustomFeats, setCustomSubclasses } from "../content/customContent";
import { listCustomFeats, listCustomSubclasses } from "../db/spellRepository";
import { Link, NavLink, Outlet } from "react-router";
import { dismissReceived, startCloudSync, useCloudState } from "../cloud/cloudSync";
import { listMyTables } from "../cloud/tablesApi";
import { useAppMode } from "./appMode";
import DamageNotices from "./damage/DamageNotices";
import SavePrompts from "./damage/SavePrompts";
import { startCombatBroadcast } from "../cloud/combatLive";
import { startSaveFeed } from "./damage/saveFeed";
import { startDamageFeed } from "./damage/damageFeed";
import ModeSwitch from "./components/ModeSwitch";
import NavIcon from "./components/NavIcon";
import CritEffect from "./dice/CritEffect";
import DiceTray from "./dice/DiceTray";
import { setRollContext } from "./dice/diceStore";
import { startRollFeed } from "./dice/rollFeed";
import { useDice3dEnabled } from "./dice3d/settings";
import UpdatePrompt from "./pwa/UpdatePrompt";
import { useOnlineStatus } from "./pwa/connection";

// Los dados 3D (con three.js) se descargan aparte, solo si están encendidos.
const Dice3DOverlay = lazy(() => import("./dice3d/Dice3DOverlay"));

export default function AppLayout() {
  const online = useOnlineStatus();
  const dice3d = useDice3dEnabled();
  const { received, userId } = useCloudState();
  const dm = useAppMode() === "dm";
  // Las subclases del jugador (paquetes, mesa y asistente) para que la hoja calcule sus efectos.
  // Se cargan aquí una vez; al cambiar, esta pantalla se vuelve a dibujar y las hojas con ella.
  const customSubclasses = useLiveQuery(listCustomSubclasses, []);
  if (customSubclasses) setCustomSubclasses(customSubclasses);
  const customFeats = useLiveQuery(listCustomFeats, []);
  if (customFeats) setCustomFeats(customFeats);

  // Arranca la sincronización con la nube (si está configurada y hay sesión iniciada).
  useEffect(() => startCloudSync(), []);

  // Con sesión iniciada, escucha en vivo las tiradas de mis mesas.
  useEffect(() => {
    setRollContext(userId);
    if (!userId) return;
    listMyTables(userId)
      .then(({ asDm, asPlayer }) =>
        setRollContext(userId, new Map([...asDm, ...asPlayer].map((table) => [table.id, table.name]))),
      )
      .catch(() => undefined);
    const stopRolls = startRollFeed(userId);
    const stopDamage = startDamageFeed(userId); // daño que manda el DM a mis personajes
    const stopSaves = startSaveFeed(userId); // salvaciones que me pide el DM
    const stopCombat = startCombatBroadcast(); // mis PG y estados, al instante a mi mesa
    return () => {
      stopRolls();
      stopDamage();
      stopSaves();
      stopCombat();
    };
  }, [userId]);

  return (
    <div className="app">
      <header className="app-header">
        <Link to="/" className="brand">
          <img src={`${import.meta.env.BASE_URL}arte/logo-64.webp`} alt="" width="32" height="32" />
          Grimorio
        </Link>
        <nav className="main-nav">
          {dm ? (
            <>
              <NavLink to="/" end>
                Mis mesas
              </NavLink>
              <NavLink to="/bestiario">Bestiario</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end>
                Personajes
              </NavLink>
              <NavLink to="/mesas">Mesas</NavLink>
            </>
          )}
          <NavLink to="/catalogo">Catálogo</NavLink>
          <NavLink to="/ajustes">Ajustes</NavLink>
        </nav>
        <ModeSwitch />
      </header>

      {!online && (
        <p className="offline-banner" role="status">
          Sin conexión. Todo sigue funcionando; tus cambios se guardan en este dispositivo.
        </p>
      )}

      <main className="app-main">
        <Outlet />
      </main>

      {/* En el teléfono, la navegación va abajo, al alcance del pulgar. */}
      <nav className="bottom-nav" aria-label="Navegación principal">
        {dm ? (
          <>
            <NavLink to="/" end>
              <NavIcon name="tables" />
              Mis mesas
            </NavLink>
            <NavLink to="/bestiario">
              <NavIcon name="bestiary" />
              Bestiario
            </NavLink>
          </>
        ) : (
          <>
            <NavLink to="/" end>
              <NavIcon name="characters" />
              Personajes
            </NavLink>
            <NavLink to="/mesas">
              <NavIcon name="tables" />
              Mesas
            </NavLink>
          </>
        )}
        <NavLink to="/catalogo">
          <NavIcon name="catalog" />
          Catálogo
        </NavLink>
        <NavLink to="/ajustes">
          <NavIcon name="settings" />
          Ajustes
        </NavLink>
      </nav>

      <footer className="app-footer">
        Herramienta personal no oficial, compatible con 5E. Incluye material del SRD 5.1 y SRD 5.2.1 (CC-BY-4.0).
      </footer>

      {received.length > 0 && (
        <div className="pwa-toast award-toast" role="status">
          <p>
            <strong>Tu DM te dio:</strong>
          </p>
          <ul>
            {received.map((award, index) => (
              <li key={index}>
                {award.characterName}: {award.text}
              </li>
            ))}
          </ul>
          <div className="pwa-toast-actions">
            <button type="button" className="button button-primary" onClick={dismissReceived}>
              ¡Genial!
            </button>
          </div>
        </div>
      )}

      <DiceTray />
      <CritEffect />
      <DamageNotices />
      <SavePrompts />
      {dice3d && (
        <Suspense fallback={null}>
          <Dice3DOverlay />
        </Suspense>
      )}

      <UpdatePrompt />
    </div>
  );
}
