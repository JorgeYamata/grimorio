import { useSyncExternalStore } from "react";
import { rollForTable } from "../../cloud/rollsApi";
import type { Character } from "../../models/character";
import { tableRollToShown, type ShownRoll, type TableRoll } from "../../models/tableRoll";
import { rollFormula, type RollMode } from "../../rules/dice";

// Estado de los dados para toda la app: la bandeja, la tirada que se está animando,
// el historial y los avisos de tiradas de otros jugadores.

export interface DiceState {
  open: boolean;
  current: ShownRoll | null; // la tirada que se muestra con animación
  history: ShownRoll[]; // las más recientes primero
  incoming: ShownRoll[]; // avisos de tiradas de otros (desaparecen solos)
  error: string;
  busy: boolean;
  mode: RollMode; // la próxima tirada de d20: normal, con ventaja o con desventaja
  context: { character: Character | null; table: { id: string; name: string } | null; secret: boolean };
}

let state: DiceState = {
  open: false,
  current: null,
  history: [],
  incoming: [],
  error: "",
  busy: false,
  mode: "normal",
  context: { character: null, table: null, secret: false },
};
const listeners = new Set<() => void>();
let myUserId: string | null = null;
const tableNames = new Map<string, string>();

function setState(changes: Partial<DiceState>) {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
}

export function useDice(): DiceState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

// Para leer el estado fuera de React (pruebas).
export const getDiceState = (): DiceState => state;

export const openTray = () => setState({ open: true, error: "" });
export const setMode = (mode: RollMode) => setState({ mode });

// Lo que se está viendo (una hoja o una mesa): las tiradas de la bandeja usan ese personaje o esa mesa.
export function setDiceContext(context: Partial<DiceState["context"]>) {
  setState({ context: { ...state.context, ...context } });
}
export const closeTray = () => setState({ open: false, current: null, error: "" });

// Quién soy y cómo se llaman mis mesas (para los avisos).
export function setRollContext(userId: string | null, names: Map<string, string> = new Map()) {
  myUserId = userId;
  tableNames.clear();
  names.forEach((name, id) => tableNames.set(id, name));
}

export interface RollRequest {
  formula: string;
  mode?: RollMode;
  label?: string;
  character?: Character | null; // si está en una mesa, la tirada se comparte ahí
  characterName?: string; // quién tira, si no es un personaje (un monstruo del DM)
  table?: { id: string; name: string } | null; // para tirar directo en una mesa (el DM)
  secret?: boolean;
  online?: boolean; // si hay sesión e internet
  critOn?: number; // ataque con crítico ampliado (Crítico mejorado del Campeón)
}

function addHistory(roll: ShownRoll) {
  setState({ history: [roll, ...state.history.filter((entry) => entry.id !== roll.id)].slice(0, 50) });
}

// Devuelve la tirada (o null si falló), por si quien tira necesita el resultado.
export async function roll(request: RollRequest): Promise<ShownRoll | null> {
  const mode = request.mode ?? state.mode;
  const label = request.label ?? "";
  const table = request.table ?? (request.online ? (request.character?.dmTable ?? null) : null);
  setState({ open: true, error: "", busy: true, mode: "normal" }); // la ventaja vale para una sola tirada

  try {
    if (table && request.online) {
      const saved = await rollForTable({
        tableId: table.id,
        formula: request.formula,
        mode,
        label,
        characterName: request.character?.name ?? request.characterName ?? "",
        secret: request.secret ?? false,
      });
      const shown = { ...tableRollToShown(saved, myUserId, table.name), critOn: request.critOn };
      addHistory(shown);
      setState({ current: shown, busy: false });
      return shown;
    }
    const result = rollFormula(request.formula, mode);
    const shown: ShownRoll = {
      id: crypto.randomUUID(),
      who: request.character?.name ?? request.characterName ?? "Tú",
      label,
      formula: request.formula,
      mode,
      result,
      secret: false,
      tableId: null,
      tableName: null,
      at: new Date().toISOString(),
      mine: true,
      critOn: request.critOn,
    };
    addHistory(shown);
    setState({ current: shown, busy: false });
    return shown;
  } catch (error) {
    setState({ busy: false, error: error instanceof Error ? error.message : "No se pudo tirar." });
    return null;
  }
}

// Llega por tiempo real cuando alguien tira en una de mis mesas.
export function receiveRemoteRoll(roll: TableRoll) {
  if (roll.user_id === myUserId) return; // la mía ya se mostró
  const shown = tableRollToShown(roll, myUserId, tableNames.get(roll.table_id) ?? null);
  addHistory(shown);
  setState({ incoming: [...state.incoming, shown].slice(-4) });
  setTimeout(() => dismissIncoming(shown.id), 9000);
}

export function dismissIncoming(id: string) {
  setState({ incoming: state.incoming.filter((entry) => entry.id !== id) });
}

// Para la lista de una mesa: las tiradas recientes de esa mesa (en vivo y las mías).
export function rollsForTable(history: ShownRoll[], tableId: string): ShownRoll[] {
  return history.filter((entry) => entry.tableId === tableId);
}
