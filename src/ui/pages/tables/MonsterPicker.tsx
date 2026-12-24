import { useState } from "react";
import { addMonstersToInitiative } from "../../../cloud/initiativeApi";
import {
  CHALLENGE_RATINGS,
  emptyMonsterFilters,
  filterMonsters,
  formatModifier,
  MONSTER_SIZES,
  MONSTER_TYPES,
  monsterInitiative,
  MOVEMENTS,
  SRD_MONSTERS,
  type Monster,
  type MonsterFilters,
} from "../../../content/srd/monsters";
import { difficultyLabels, rateEncounter, type EncounterRating } from "../../../models/encounter";
import MonsterCard from "../../components/MonsterCard";

interface MonsterPickerProps {
  tableId: string;
  edition: "2014" | "2024";
  partyLevels: number[]; // niveles de los personajes de la mesa
  enemyMonsterIds: string[]; // criaturas que ya están en la iniciativa (o en el encuentro que se arma)
  onPick?: (monster: Monster, count: number) => void; // armar un encuentro: agrega al borrador, no a la iniciativa
}

const PAGE = 20;

// Solo el DM, dentro de la mesa: buscar criaturas del bestiario y meterlas a la iniciativa sin salir.
// Trae el bestiario, por eso se carga aparte (lazy).
export default function MonsterPicker({ tableId, edition, partyLevels, enemyMonsterIds, onPick }: MonsterPickerProps) {
  const [filters, setFilters] = useState<MonsterFilters>(emptyMonsterFilters);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const update = (changes: Partial<MonsterFilters>) => {
    setFilters({ ...filters, ...changes });
    setLimit(PAGE);
  };
  const results = filterMonsters(SRD_MONSTERS, filters);
  const xpOf = (id: string) => SRD_MONSTERS.find((monster) => monster.id === id)?.xp ?? 0;
  const currentXp = enemyMonsterIds.map(xpOf);
  const current = rateEncounter(partyLevels, currentXp, edition);

  return (
    <div className="monster-picker">
      <EncounterMeter
        rating={current}
        edition={edition}
        partyCount={partyLevels.length}
        empty={currentXp.length === 0}
      />
      <div className="filters picker-filters">
        <label className="field filter-search">
          <span>Buscar criatura</span>
          <input
            value={filters.text}
            placeholder="Goblin, lobo, dragón…"
            onChange={(event) => update({ text: event.target.value })}
          />
        </label>
        <label className="field">
          <span>Tipo</span>
          <select value={filters.type} onChange={(event) => update({ type: event.target.value })}>
            <option value="">Todos</option>
            {MONSTER_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tamaño</span>
          <select value={filters.size} onChange={(event) => update({ size: event.target.value })}>
            <option value="">Todos</option>
            {MONSTER_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Se mueve</span>
          <select
            value={filters.movement}
            onChange={(event) => update({ movement: event.target.value as MonsterFilters["movement"] })}
          >
            <option value="">Como sea</option>
            {MOVEMENTS.map((movement) => (
              <option key={movement.id} value={movement.id}>
                {movement.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Desafío desde</span>
          <select value={filters.crMin} onChange={(event) => update({ crMin: event.target.value })}>
            <option value="">—</option>
            {CHALLENGE_RATINGS.map((cr) => (
              <option key={cr} value={cr}>
                {cr}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>hasta</span>
          <select value={filters.crMax} onChange={(event) => update({ crMax: event.target.value })}>
            <option value="">—</option>
            {CHALLENGE_RATINGS.map((cr) => (
              <option key={cr} value={cr}>
                {cr}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted">
        {results.length} criatura{results.length === 1 ? "" : "s"}
      </p>
      <ul className="monster-list">
        {results.slice(0, limit).map((monster) => {
          const open = monster.id === openId;
          return (
            <li key={monster.id} className={open ? "open" : ""}>
              <button
                type="button"
                className="monster-row"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : monster.id)}
              >
                <span className="monster-row-name">
                  <strong>{monster.name}</strong>
                  <span className="muted">
                    {monster.type} {monster.size.toLowerCase()}
                  </span>
                </span>
                <span className="monster-row-stats">
                  <span title="Desafío">VD {monster.cr}</span>
                  <span title="Experiencia">{monster.xp.toLocaleString("es-MX")} XP</span>
                  <span title="Puntos de golpe">PG {monster.hp}</span>
                </span>
              </button>
              {open && (
                <MonsterCard monster={monster}>
                  <AddMonster
                    tableId={tableId}
                    monster={monster}
                    preview={(count) =>
                      rateEncounter(partyLevels, [...currentXp, ...Array<number>(count).fill(monster.xp)], edition)
                    }
                    edition={edition}
                    onPick={onPick}
                  />
                </MonsterCard>
              )}
            </li>
          );
        })}
      </ul>
      {results.length > limit && (
        <button type="button" className="button" onClick={() => setLimit(limit + PAGE)}>
          Ver más ({results.length - limit})
        </button>
      )}
    </div>
  );
}

function EncounterMeter({
  rating,
  edition,
  partyCount,
  empty,
}: {
  rating: EncounterRating | null;
  edition: "2014" | "2024";
  partyCount: number;
  empty: boolean;
}) {
  if (partyCount === 0) {
    return (
      <p className="hint">Cuando tus jugadores liguen su personaje, aquí verás qué tan difícil es el encuentro.</p>
    );
  }
  if (empty || !rating) {
    return <p className="hint">Agrega criaturas y aquí verás qué tan difícil es el encuentro para tu grupo.</p>;
  }
  return (
    <div className={`encounter-meter difficulty-${rating.difficulty}`}>
      <strong>Encuentro: {difficultyLabels[edition][rating.difficulty]}</strong>
      <span className="muted">
        {" "}
        · {rating.xp.toLocaleString("es-MX")} XP
        {edition === "2014" ? " (ajustada por cantidad)" : ""} para {partyCount} personaje
        {partyCount === 1 ? "" : "s"} ·{" "}
        {rating.thresholds.map((goal) => `${goal.label} ${goal.xp.toLocaleString("es-MX")}`).join(" · ")}
      </span>
    </div>
  );
}

function AddMonster({
  tableId,
  monster,
  preview,
  edition,
  onPick,
}: {
  tableId: string;
  monster: Monster;
  preview: (count: number) => EncounterRating | null;
  edition: "2014" | "2024";
  onPick?: (monster: Monster, count: number) => void;
}) {
  const [count, setCount] = useState("1");
  const [together, setTogether] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const bonus = monsterInitiative(monster);
  const amount = Math.max(1, Math.min(10, Number.parseInt(count, 10) || 1));
  const after = preview(amount);

  async function handleAdd() {
    if (onPick) {
      onPick(monster, amount);
      setMessage(`Agregaste ${amount === 1 ? monster.name : `${amount} × ${monster.name}`} al encuentro.`);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const names = await addMonstersToInitiative(
        tableId,
        { id: monster.id, name: monster.name, hp: monster.hp, initiativeBonus: bonus },
        amount,
        together,
      );
      setMessage(
        `${names.length === 1 ? `${names[0]} entró` : `Entraron ${names.length}`} a la iniciativa (tirada oculta).`,
      );
    } catch (addError) {
      const text = addError instanceof Error ? addError.message : "No se pudo agregar.";
      setMessage(/roll_initiative_monster/.test(text) ? `${text} (falta correr supabase/iniciativa-3.sql)` : text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="monster-initiative">
      <label className="field">
        <span>Cuántos</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={10}
          value={count}
          onChange={(event) => setCount(event.target.value)}
        />
      </label>
      {amount > 1 && !onPick && (
        <label className="checkbox">
          <input type="checkbox" checked={together} onChange={(event) => setTogether(event.target.checked)} />
          Una sola iniciativa para todos
        </label>
      )}
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void handleAdd()}>
        {onPick ? "Agregar al encuentro" : `Agregar a la iniciativa (${formatModifier(bonus)})`}
      </button>
      {after && (
        <p className="hint">
          Con {amount === 1 ? "esta criatura" : `estas ${amount}`}, el encuentro quedaría:{" "}
          <strong>{difficultyLabels[edition][after.difficulty]}</strong>
        </p>
      )}
      {message && <p className="hint">{message}</p>}
    </div>
  );
}
