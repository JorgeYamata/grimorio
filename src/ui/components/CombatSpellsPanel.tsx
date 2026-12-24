import { useState } from "react";
import { Link } from "react-router";
import { updateCharacter } from "../../db/characterRepository";
import type { Character } from "../../models/character";
import type { Spell } from "../../models/spell";
import {
  castSpell,
  restorePactSlot,
  restoreSlot,
  setConcentration,
  type SlotChoice,
  type SlotTotals,
} from "../../models/spellbook";
import type { CharacterStats } from "../../rules/characterStats";
import { spellLimits } from "../../rules/core/preparedSpells";
import { useSpellCatalog } from "../hooks/useSpellCatalog";
import { slotOptions } from "../spells/slotOptions";
import SpellCard from "./SpellCard";
import SpellCastPanel from "./SpellCastPanel";

interface CombatSpellsPanelProps {
  character: Character;
  stats: CharacterStats;
}

type Spellcasting = Character["spellcasting"];

// En la pestaña Combate: los hechizos listos para lanzar, los espacios que quedan y la concentración,
// sin ir a la pestaña de Hechizos. Lanzar aquí hace lo mismo que allá (gasta el espacio, abre las tiradas
// y "¿A quién le cae?").
export default function CombatSpellsPanel({ character, stats }: CombatSpellsPanelProps) {
  const catalog = useSpellCatalog();
  const { spellcasting } = character;
  const [onlyCombat, setOnlyCombat] = useState(true);
  const [message, setMessage] = useState("");
  const totals: SlotTotals = { slots: stats.spellcasting.slots, pact: stats.spellcasting.pact };

  // Si alguna clase prepara hechizos, los "conocidos" (en el libro pero sin preparar) no se pueden lanzar.
  const prepares = spellLimits(character, stats.modifiers).some((limit) => limit.kind === "prepared");
  const ready = spellcasting.spells
    .map((entry) => ({ entry, spell: catalog.find(entry.spellId) }))
    .filter((item): item is { entry: (typeof spellcasting.spells)[number]; spell: Spell } => Boolean(item.spell))
    .filter(({ entry, spell }) => spell.level === 0 || entry.status !== "known" || !prepares);
  const combatSpells = ready.filter(({ spell }) => spell.effect !== null);
  const shown = (onlyCombat && combatSpells.length > 0 ? combatSpells : ready).sort(
    (a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name, "es"),
  );

  if (spellcasting.spells.length === 0) return null; // no es lanzador (o aún no tiene hechizos)

  const hasSlots = totals.slots.some((total) => total > 0) || totals.pact.count > 0;
  const concentration = spellcasting.concentration ? catalog.find(spellcasting.concentration) : undefined;

  function save(next: Spellcasting) {
    void updateCharacter(character.id, { spellcasting: next });
  }

  function cast(spell: Spell, choice: SlotChoice | null): boolean {
    const current = spellcasting.concentration;
    if (spell.concentration && current && current !== spell.id) {
      const currentName = catalog.find(current)?.name ?? "otro hechizo";
      if (!window.confirm(`Ya te concentras en ${currentName}. Si lanzas ${spell.name}, esa termina. ¿Continuar?`)) {
        return false;
      }
    }
    try {
      save(castSpell(spellcasting, spell, choice, totals));
      setMessage("");
      return true;
    } catch (castError) {
      setMessage(castError instanceof Error ? castError.message : "No se pudo lanzar.");
      return false;
    }
  }

  function undo(choice: SlotChoice, previousConcentration: string | null) {
    const restored = choice === "pact" ? restorePactSlot(spellcasting) : restoreSlot(spellcasting, choice);
    save(setConcentration(restored, previousConcentration));
  }

  return (
    <section className="panel combat-spells">
      <div className="section-header">
        <h2>Hechizos</h2>
        {combatSpells.length > 0 && combatSpells.length < ready.length && (
          <label className="checkbox">
            <input type="checkbox" checked={onlyCombat} onChange={(event) => setOnlyCombat(event.target.checked)} />
            Solo los que tiran dados
          </label>
        )}
      </div>

      {hasSlots && (
        <div className="slot-summary" aria-label="Espacios de conjuro que quedan">
          {totals.slots.map((total, index) =>
            total > 0 ? (
              <span key={index} className="slot-chip">
                Nv {index + 1}: <strong>{Math.max(0, total - (spellcasting.slotsUsed[index] ?? 0))}</strong>/{total}
              </span>
            ) : null,
          )}
          {totals.pact.count > 0 && (
            <span className="slot-chip">
              Pacto (nv {totals.pact.level}):{" "}
              <strong>{Math.max(0, totals.pact.count - spellcasting.pactSlotsUsed)}</strong>/{totals.pact.count}
            </span>
          )}
        </div>
      )}

      {concentration && (
        <p className="concentration-line">
          Concentrado en <strong>{concentration.name}</strong>{" "}
          <button type="button" className="link-button" onClick={() => save(setConcentration(spellcasting, null))}>
            Terminar
          </button>
        </p>
      )}

      {shown.length === 0 ? (
        <p className="muted">
          No tienes hechizos preparados. Prepáralos en la pestaña <Link to="../hechizos">Hechizos</Link>.
        </p>
      ) : (
        <div className="spell-list">
          {shown.map(({ spell }) => (
            <SpellCard
              key={spell.id}
              spell={spell}
              aside={spell.concentration ? <span className="item-tag">Concentración</span> : undefined}
              actions={
                <QuickCast
                  spell={spell}
                  options={slotOptions(spell, totals, spellcasting.slotsUsed, spellcasting.pactSlotsUsed)}
                  pactLevel={totals.pact.level}
                  character={character}
                  stats={stats}
                  onCast={(choice) => {
                    const before = spellcasting.concentration;
                    return cast(spell, choice) ? before : undefined;
                  }}
                  onUndo={undo}
                />
              }
            />
          ))}
        </div>
      )}
      {message && <p className="field-error">{message}</p>}
    </section>
  );
}

function QuickCast({
  spell,
  options,
  pactLevel,
  character,
  stats,
  onCast,
  onUndo,
}: {
  spell: Spell;
  options: { value: string; label: string }[];
  pactLevel: number;
  character: Character;
  stats: CharacterStats;
  onCast: (choice: SlotChoice | null) => string | null | undefined; // undefined = no se lanzó
  onUndo: (choice: SlotChoice, previousConcentration: string | null) => void;
}) {
  const [choice, setChoice] = useState("");
  const [cast, setCast] = useState<{ level: number; slot: SlotChoice | null; before: string | null } | null>(null);
  const selected = options.some((option) => option.value === choice) ? choice : (options[0]?.value ?? "");
  const canCast = spell.level === 0 || selected !== "";

  function handleCast() {
    const slot: SlotChoice | null = spell.level === 0 ? null : selected === "pact" ? "pact" : Number(selected);
    const before = onCast(slot);
    if (before === undefined) return;
    setCast({ level: slot === null ? 0 : slot === "pact" ? pactLevel : slot, slot, before });
  }

  return (
    <>
      <div className="spell-actions">
        {spell.level > 0 && (
          <select
            value={selected}
            aria-label="Espacio para lanzar"
            disabled={options.length === 0}
            onChange={(event) => setChoice(event.target.value)}
          >
            {options.length === 0 ? (
              <option value="">Sin espacios</option>
            ) : (
              options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            )}
          </select>
        )}
        <button type="button" className="button small button-primary" disabled={!canCast} onClick={handleCast}>
          Lanzar
        </button>
      </div>
      {cast && cast.slot !== null && (
        <p className="hint cast-undo">
          ¿Fue por error?{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              onUndo(cast.slot!, cast.before);
              setCast(null);
            }}
          >
            Deshacer y devolver el espacio
          </button>
        </p>
      )}
      {cast &&
        (spell.effect ? (
          <SpellCastPanel
            spell={spell}
            effect={spell.effect}
            castLevel={cast.level}
            character={character}
            stats={stats}
          />
        ) : (
          <p className="hint cast-panel">
            {cast.level === 0 ? "Truco lanzado." : `Lanzado a nivel ${cast.level}.`} Este hechizo no tiene tiradas.
          </p>
        ))}
    </>
  );
}
