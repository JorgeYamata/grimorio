import { useNavigate } from "react-router";
import { setAppMode, useAppMode, type AppMode } from "../appMode";

// Interruptor Jugador / DM de la barra superior. Al cambiar, vuelve al inicio de ese modo.
export default function ModeSwitch() {
  const mode = useAppMode();
  const navigate = useNavigate();

  function choose(next: AppMode) {
    if (next === mode) return;
    setAppMode(next);
    navigate("/");
  }

  return (
    <div className="mode-switch" role="group" aria-label="Modo de la app">
      <button type="button" aria-pressed={mode === "player"} onClick={() => choose("player")}>
        Jugador
      </button>
      <button type="button" aria-pressed={mode === "dm"} onClick={() => choose("dm")}>
        DM
      </button>
    </div>
  );
}
