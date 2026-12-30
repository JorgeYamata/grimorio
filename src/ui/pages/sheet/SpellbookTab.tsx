import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { emptySpellFilters, filterSpells } from "../../../content/spellFilters";
import { updateCharacter } from "../../../db/characterRepository";
import { spellStatusSchema, type Character, type SpellStatus } from "../../../models/character";
import { spellClassSchema, type Spell, type SpellClass } from "../../../models/spell";
import {
  addSpell,
  castSpell,
  removeSpell,
  restorePactSlot,
  restoreSlot,
  setConcentration,
  setSpellStatus,
  spendPactSlot,
  spendSlot,
  type SlotChoice,
  type SlotTotals,
} from "../../../models/spellbook";
import { computeStats, type CharacterStats } from "../../../rules/characterStats";
import { longRestChanges, shortRestChanges } from "../../../rules/core/rest";
import SpellCard from "../../components/SpellCard";
import { slotOptions } from "../../spells/slotOptions";
import SpellCastPanel from "../../components/SpellCastPanel";
import MetamagicPanel from "../../components/MetamagicPanel";
import SlotRecoveryPanel from "../../components/SlotRecoveryPanel";
import { checkAddSpell, checkStatusChange, spellCounts, spellLimits } from "../../../rules/core/preparedSpells";
import RollButton from "../../dice/RollButton";
import { useSpellCatalog } from "../../hooks/useSpellCatalog";
import { abilityLabels, formatModifier } from "../../labels";
import { spellClassLabels } from "../../spellLabels";

type Spellcasting = Character["spellcasting"];

const statusLabels: Record<SpellStatus, string> = {
  known: "Conocido",
  prepared: "Preparado",
  always: "Siempre preparado",
};

// Segundos para deshacer un espacio gastado por error.
const UNDO_MS = 15000;

interface SpellActionsProps {
  spell: Spell;
  status: SpellStatus;
  options: { value: string; label: string }[];
  character: Character;
  stats: CharacterStats;
  pactLevel: number;
  onCast: (choice: SlotChoice | null) => boolean; // true si se pudo lanzar
  onStatus: (status: SpellStatus) => void;
  onRemove: () => void;
  onUndo?: () => void; // presente mientras se pueda deshacer el último lanzamiento de este hechizo
}

function SpellActions({
  spell,
  status,
  options,
  character,
  stats,
  pactLevel,
  onCast,
  onStatus,
  onRemove,
  onUndo,
}: SpellActionsProps) {
  const [choice, setChoice] = useState("");
  const [castLevel, setCastLevel] = useState<number | null>(null); // nivel al que se lanzó (0 = truco)
  const effect = spell.effect ?? null;
  const selected = options.some((option) => option.value === choice) ? choice : (options[0]?.value ?? "");
  const canCast = spell.level === 0 || selected !== "";

  function cast() {
    const slot: SlotChoice | null = spell.level === 0 ? null : selected === "pact" ? "pact" : Number(selected);
    if (!onCast(slot)) return;
    setCastLevel(slot === null ? 0 : slot === "pact" ? pactLevel : slot);
  }

  return (
    <>
      <div className="spell-actions">
        <select
          value={status}
          aria-label="Estado del hechizo"
          onChange={(event) => onStatus(event.target.value as SpellStatus)}
        >
          {spellStatusSchema.options.map((option) => (
            <option key={option} value={option}>
              {statusLabels[option]}
            </option>
          ))}
        </select>

        {spell.level > 0 && (
          <select
            value={selected}
            aria-label="Espacio para lanzar"
            disabled={options.length === 0}
            onChange={(event) => setChoice(event.target.value)}
          >
            {options.length === 0 ? (
              <option value="">Sin espacios disponibles</option>
            ) : (
              options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))
            )}
          </select>
        )}

        <button type="button" className="button small button-primary" disabled={!canCast} onClick={cast}>
          Lanzar
        </button>
        <button type="button" className="button small button-danger" onClick={onRemove}>
          Quitar
        </button>
      </div>
      {castLevel !== null && onUndo && spell.level > 0 && (
        <p className="hint cast-undo">
          ¿Lo lanzaste por error?{" "}
          <button
            type="button"
            className="link-button"
            onClick={() => {
              onUndo();
              setCastLevel(null);
            }}
          >
            Deshacer y devolver el espacio
          </button>
        </p>
      )}
      {castLevel !== null &&
        (effect ? (
          <SpellCastPanel spell={spell} effect={effect} castLevel={castLevel} character={character} stats={stats} />
        ) : (
          <p className="hint cast-panel">
            {castLevel === 0 ? "Truco lanzado." : `Lanzado a nivel ${castLevel}.`} Este hechizo no tiene tiradas.
          </p>
        ))}
    </>
  );
}

export default function SpellbookTab() {
  const character = useOutletContext<Character>();
  const catalog = useSpellCatalog();
  const stats = computeStats(character);
  const { spellcasting } = character;
  const totals: SlotTotals = {
    slots: stats.spellcasting.slots,
    pact: stats.spellcasting.pact,
  };

  const [message, setMessage] = useState("");
  const [onlyPrepared, setOnlyPrepared] = useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState<SpellClass | "all">("all");
  const [showAll, setShowAll] = useState(false); // ver también hechizos de otras listas
  // Último espacio gastado: se puede deshacer durante unos segundos (los espacios solo vuelven con descanso).
  const [lastSpend, setLastSpend] = useState<{
    slot: number | "pact";
    text: string;
    spellId?: string; // si se gastó al lanzar un hechizo
    concentration?: string | null; // concentración que había antes de lanzarlo
  } | null>(null);

  useEffect(() => {
    if (!lastSpend) return;
    const timer = window.setTimeout(() => setLastSpend(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [lastSpend]);

  const saveSpellcasting = (next: Spellcasting) => updateCharacter(character.id, { spellcasting: next });

  // Límite de hechizos preparados (o conocidos en 2014) según clase y nivel.
  const limits = spellLimits(character, stats.modifiers);
  const counts = spellCounts(
    spellcasting.spells.map((entry) => ({ status: entry.status, level: catalog.find(entry.spellId)?.level ?? 1 })),
    limits,
  );

  function changeStatus(spell: Spell, from: SpellStatus, to: SpellStatus) {
    const problem = checkStatusChange(counts, from, to, spell.level);
    if (problem) return setMessage(problem);
    tryUpdate(() => setSpellStatus(spellcasting, spell.id, to));
  }

  function addToList(spell: Spell) {
    const problem = checkAddSpell(counts, spell.level);
    if (problem) return setMessage(problem);
    tryUpdate(() => addSpell(spellcasting, spell.id));
  }

  // Aplica un cambio; si las reglas lo impiden (p. ej. sin espacios), muestra el motivo.
  function tryUpdate(change: () => Spellcasting): boolean {
    try {
      const next = change();
      setMessage("");
      void saveSpellcasting(next);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo hacer el cambio.");
      return false;
    }
  }

  function handleCast(spell: Spell, choice: SlotChoice | null): boolean {
    const current = spellcasting.concentration;
    if (spell.concentration && current && current !== spell.id) {
      const currentName = catalog.find(current)?.name ?? "otro hechizo";
      const confirmed = window.confirm(
        `Ya te concentras en ${currentName}. Si lanzas ${spell.name}, esa concentración termina. ¿Continuar?`,
      );
      if (!confirmed) return false;
    }
    const cast = tryUpdate(() => castSpell(spellcasting, spell, choice, totals));
    if (cast && choice !== null && spell.level > 0) {
      const where = choice === "pact" ? "un espacio de pacto" : `un espacio de nivel ${choice}`;
      setLastSpend({
        slot: choice,
        text: `Lanzaste ${spell.name} con ${where}`,
        spellId: spell.id,
        concentration: spellcasting.concentration,
      });
    }
    return cast;
  }

  function spendByHand(slot: number | "pact", total: number) {
    const spent = tryUpdate(() =>
      slot === "pact" ? spendPactSlot(spellcasting, total) : spendSlot(spellcasting, slot, total),
    );
    if (spent) {
      setLastSpend({
        slot,
        text: slot === "pact" ? "Gastaste un espacio de pacto" : `Gastaste un espacio de nivel ${slot}`,
      });
    }
  }

  function undoSpend() {
    if (!lastSpend) return;
    const { slot, spellId, concentration } = lastSpend;
    tryUpdate(() => {
      const restored = slot === "pact" ? restorePactSlot(spellcasting) : restoreSlot(spellcasting, slot);
      // Deshacer un lanzamiento también deshace la concentración que inició.
      return spellId !== undefined ? setConcentration(restored, concentration ?? null) : restored;
    });
    setLastSpend(null);
  }

  function handleLongRest() {
    const confirmed = window.confirm(
      "¿Descanso largo? Recuperas tus PG, todos los espacios de conjuro y los recursos de clase, y termina la concentración.",
    );
    if (confirmed) void updateCharacter(character.id, longRestChanges(character));
  }

  function handleShortRest() {
    if (
      window.confirm(
        "¿Descanso corto? Recuperas los espacios de pacto y los recursos de clase que vuelven con descanso corto.",
      )
    ) {
      void updateCharacter(character.id, shortRestChanges(character));
    }
  }

  const myEntries = spellcasting.spells
    .map((entry) => ({ entry, spell: catalog.find(entry.spellId) }))
    .filter(({ entry, spell }) => !onlyPrepared || entry.status !== "known" || spell?.level === 0)
    .sort(
      (a, b) =>
        (a.spell?.level ?? 99) - (b.spell?.level ?? 99) ||
        (a.spell?.name ?? "").localeCompare(b.spell?.name ?? "", "es"),
    );

  const ownedIds = new Set(spellcasting.spells.map((entry) => entry.spellId));
  // Listas de conjuros de las clases del personaje. Un hechizo sin clases (personalizado) cuenta como de cualquiera.
  const myLists = new Set<string>(
    character.classes.flatMap((characterClass) =>
      characterClass.classId && (spellClassSchema.options as string[]).includes(characterClass.classId)
        ? [characterClass.classId]
        : [],
    ),
  );
  const inMyLists = (spell: Spell) =>
    myLists.size === 0 || spell.classes.length === 0 || spell.classes.some((spellClass) => myLists.has(spellClass));
  const onlyMine = !showAll && classFilter === "all" && myLists.size > 0;
  const searching = search.trim() !== "" || classFilter !== "all" || onlyMine;
  const searchResults = searching
    ? filterSpells(catalog.forEdition(character.edition), {
        ...emptySpellFilters,
        text: search,
        spellClass: classFilter,
      })
        .filter((spell) => !onlyMine || inMyLists(spell))
        .slice(0, 30)
    : [];

  const concentrationSpell = spellcasting.concentration ? catalog.find(spellcasting.concentration) : undefined;
  const hasSlots = totals.slots.some((total) => total > 0) || totals.pact.count > 0;
  const pactRemaining = totals.pact.count - spellcasting.pactSlotsUsed;

  return (
    <div className="spellbook">
      <section className="panel">
        <h2>Lanzamiento de conjuros</h2>
        {stats.spellcasting.classes.length === 0 ? (
          <p className="hint">Elige el tipo de lanzador y la característica para conjuros en la pestaña Datos.</p>
        ) : (
          stats.spellcasting.classes.map((casterClass) => (
            <div key={casterClass.classIndex} className="caster-info">
              <span className="muted">
                {casterClass.className} · {abilityLabels[casterClass.ability].long}
              </span>
              <div className="stat-row">
                <div className="stat-box">
                  <span className="stat-label">CD de conjuros</span>
                  <span className="stat-value">{casterClass.saveDc}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Ataque de conjuro</span>
                  <span className="stat-value">{formatModifier(casterClass.attackBonus)}</span>
                  <RollButton
                    label="Ataque de conjuro"
                    bonus={casterClass.attackBonus}
                    character={character}
                    test={{ kind: "attack" }}
                  />
                </div>
                {limits
                  .filter((limit) => limit.classIndex === casterClass.classIndex)
                  .map((limit) => (
                    <div key="limit" className="stat-box">
                      <span className="stat-label">
                        {limit.kind === "prepared" ? "Preparados máx." : "Conocidos máx."}
                      </span>
                      <span className="stat-value">{limit.count}</span>
                    </div>
                  ))}
              </div>
            </div>
          ))
        )}
        {counts.prepared && (
          <p className={counts.prepared.used > counts.prepared.limit ? "field-error" : "hint"}>
            Hechizos preparados (nivel 1 o más): {counts.prepared.used} de {counts.prepared.limit}.
            {counts.prepared.used > counts.prepared.limit && " Tienes de más: quita alguno de preparados."} Los trucos y
            los "siempre preparados" no cuentan.
          </p>
        )}
        {counts.known && (
          <p className={counts.enforceKnown && counts.known.used > counts.known.limit ? "field-error" : "hint"}>
            Hechizos conocidos (nivel 1 o más): {counts.known.used} de {counts.known.limit}.
            {counts.enforceKnown && counts.known.used > counts.known.limit && " Tienes de más: quita alguno."}
            {!counts.enforceKnown && " Con multiclase, revisa a mano qué hechizos son de cada clase."}
          </p>
        )}
      </section>

      {spellcasting.concentration && (
        <div className="panel concentration-banner">
          <span>
            Concentración: <strong>{concentrationSpell?.name ?? spellcasting.concentration}</strong>
          </span>
          <button
            type="button"
            className="button small"
            onClick={() => tryUpdate(() => setConcentration(spellcasting, null))}
          >
            Terminar concentración
          </button>
        </div>
      )}

      {message && <p className="field-error">{message}</p>}

      {hasSlots && (
        <section className="panel">
          <h2>Espacios de conjuro</h2>
          <p className="hint">
            Gema llena: disponible · engaste vacío: gastado. Toca un espacio disponible para gastarlo. Solo vuelven con
            los descansos o con rasgos como Recuperación arcana.
          </p>

          {totals.slots.map((total, index) => {
            if (total === 0) return null;
            const level = index + 1;
            const remaining = Math.max(0, total - spellcasting.slotsUsed[index]);
            return (
              <div key={level} className="slot-row">
                <span>Nivel {level}</span>
                <div className="slot-boxes">
                  {Array.from({ length: total }, (_, box) =>
                    box < remaining ? (
                      <button
                        key={box}
                        type="button"
                        className="slot-box available"
                        aria-label={`Gastar espacio de nivel ${level}`}
                        onClick={() => spendByHand(level, total)}
                      />
                    ) : (
                      <span key={box} className="slot-box spent" aria-label={`Espacio de nivel ${level} gastado`} />
                    ),
                  )}
                </div>
                <span className="muted">
                  {remaining} / {total}
                </span>
              </div>
            );
          })}

          {totals.pact.count > 0 && (
            <div className="slot-row">
              <span>Pacto (nivel {totals.pact.level})</span>
              <div className="slot-boxes">
                {Array.from({ length: totals.pact.count }, (_, box) =>
                  box < pactRemaining ? (
                    <button
                      key={box}
                      type="button"
                      className="slot-box available"
                      aria-label="Gastar espacio de pacto"
                      onClick={() => spendByHand("pact", totals.pact.count)}
                    />
                  ) : (
                    <span key={box} className="slot-box spent" aria-label="Espacio de pacto gastado" />
                  ),
                )}
              </div>
              <span className="muted">
                {Math.max(0, pactRemaining)} / {totals.pact.count}
              </span>
            </div>
          )}

          {lastSpend && (
            <p className="hint">
              {lastSpend.text}.{" "}
              <button type="button" className="link-button" onClick={undoSpend}>
                Deshacer
              </button>
            </p>
          )}

          <SlotRecoveryPanel character={character} stats={stats} totals={totals} />
          <MetamagicPanel character={character} stats={stats} />

          <div className="rest-buttons">
            <button type="button" className="button small" onClick={handleShortRest}>
              Descanso corto
            </button>
            <button type="button" className="button small" onClick={handleLongRest}>
              Descanso largo
            </button>
          </div>
        </section>
      )}

      {stats.alwaysPrepared.length > 0 && (
        <AlwaysPreparedPanel
          entries={stats.alwaysPrepared}
          spellcasting={spellcasting}
          catalog={catalog.all.filter((spell) => spell.edition === character.edition)}
          onChange={(next) => void saveSpellcasting(next)}
        />
      )}

      <section className="panel">
        <div className="section-header">
          <h2>Mis hechizos</h2>
          <label className="checkbox">
            <input type="checkbox" checked={onlyPrepared} onChange={(event) => setOnlyPrepared(event.target.checked)} />
            Solo preparados y trucos
          </label>
        </div>

        {myEntries.length === 0 ? (
          <div className="empty-inline">
            <img
              src={`${import.meta.env.BASE_URL}arte/vacio-hechizos.webp`}
              alt=""
              width="160"
              height="136"
              loading="lazy"
            />
            <p className="muted">Todavía no tienes hechizos. Agrégalos desde el buscador de abajo.</p>
          </div>
        ) : (
          <div className="spell-list">
            {myEntries.map(({ entry, spell }) =>
              spell ? (
                <SpellCard
                  key={entry.spellId}
                  spell={spell}
                  aside={
                    <>
                      {!inMyLists(spell) && (
                        <span
                          className="item-tag off-list"
                          title="No es de la lista de tus clases (dote o permiso del DM)"
                        >
                          Otra lista
                        </span>
                      )}
                      <span className="item-tag">{statusLabels[entry.status]}</span>
                    </>
                  }
                  actions={
                    <SpellActions
                      spell={spell}
                      status={entry.status}
                      options={slotOptions(spell, totals, spellcasting.slotsUsed, spellcasting.pactSlotsUsed)}
                      character={character}
                      stats={stats}
                      pactLevel={totals.pact.level}
                      onCast={(choice) => handleCast(spell, choice)}
                      onStatus={(status) => changeStatus(spell, entry.status, status)}
                      onRemove={() => tryUpdate(() => removeSpell(spellcasting, spell.id))}
                      onUndo={lastSpend?.spellId === spell.id ? undoSpend : undefined}
                    />
                  }
                />
              ) : (
                <div key={entry.spellId} className="spell-card missing">
                  <span className="muted">Hechizo no encontrado en el catálogo ({entry.spellId})</span>
                  <button
                    type="button"
                    className="button small button-danger"
                    onClick={() => tryUpdate(() => removeSpell(spellcasting, entry.spellId))}
                  >
                    Quitar
                  </button>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Agregar hechizos</h2>
        <p className="hint">
          Solo se muestran hechizos de las reglas {character.edition}, incluidos tus hechizos personalizados.
        </p>

        <div className="spell-search">
          <input
            value={search}
            placeholder="Buscar por nombre"
            aria-label="Buscar hechizos para agregar"
            onChange={(event) => setSearch(event.target.value)}
          />
          <label className="checkbox">
            <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
            Ver todos (también de otras listas)
          </label>
          <select
            value={classFilter}
            aria-label="Lista de conjuros de la clase"
            onChange={(event) => setClassFilter(event.target.value as SpellClass | "all")}
          >
            <option value="all">{onlyMine ? "Mis clases" : "Todas las clases"}</option>
            {spellClassSchema.options.map((spellClass) => (
              <option key={spellClass} value={spellClass}>
                {spellClassLabels[spellClass]}
              </option>
            ))}
          </select>
        </div>

        {onlyMine && (
          <p className="hint">
            Se muestran los hechizos de tus clases. Si una dote o tu DM te deja aprender uno de otra lista, marca "Ver
            todos".
          </p>
        )}
        {!searching ? (
          <p className="muted">Escribe un nombre o elige una clase para ver hechizos.</p>
        ) : searchResults.length === 0 ? (
          <p className="muted">No hay hechizos que coincidan.</p>
        ) : (
          <div className="spell-list">
            {searchResults.map((spell) => (
              <SpellCard
                key={spell.id}
                spell={spell}
                aside={
                  ownedIds.has(spell.id) ? (
                    <span className="muted spell-owned">Ya lo tienes</span>
                  ) : (
                    <button type="button" className="button small" onClick={() => addToList(spell)}>
                      + Agregar
                    </button>
                  )
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// Hechizos que un rasgo deja siempre preparados (subclases con efectos). Se agregan al libro con el estado
// "siempre preparado", que no cuenta para el límite de preparados.
function AlwaysPreparedPanel({
  entries,
  spellcasting,
  catalog,
  onChange,
}: {
  entries: CharacterStats["alwaysPrepared"];
  spellcasting: Spellcasting;
  catalog: Spell[];
  onChange: (next: Spellcasting) => void;
}) {
  const byName = new Map(catalog.map((spell) => [normalizeName(spell.name), spell]));
  const rows = entries.map((entry) => {
    const spell = byName.get(normalizeName(entry.name)) ?? null;
    const status = spell ? (spellcasting.spells.find((item) => item.spellId === spell.id)?.status ?? null) : null;
    return { ...entry, spell, status };
  });
  const pending = rows.filter((row) => row.spell && row.status !== "always");

  function apply(next: Spellcasting, spell: Spell): Spellcasting {
    const added = addSpell(next, spell.id, "always");
    return setSpellStatus(added, spell.id, "always");
  }

  return (
    <section className="panel">
      <h2>Siempre preparados por tus rasgos</h2>
      <ul className="plain-list">
        {rows.map((row, index) => (
          <li key={index}>
            <strong>{row.name}</strong> <small className="muted">· {row.source}</small>{" "}
            {!row.spell ? (
              <small className="muted">(no está en el catálogo de estas reglas)</small>
            ) : row.status === "always" ? (
              <small className="muted">✓ en tu libro</small>
            ) : (
              <button type="button" className="button small" onClick={() => onChange(apply(spellcasting, row.spell!))}>
                Agregar
              </button>
            )}
          </li>
        ))}
      </ul>
      {pending.length > 1 && (
        <button
          type="button"
          className="button"
          onClick={() => onChange(pending.reduce((next, row) => apply(next, row.spell!), spellcasting))}
        >
          Agregar todos
        </button>
      )}
    </section>
  );
}

const normalizeName = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
