import { useState, type ReactNode } from "react";
import {
  abilityModifier,
  actionRolls,
  formatModifier,
  monsterInitiative,
  type Monster,
  type MonsterEntry,
} from "../../content/srd/monsters";
import { parseActionSave, type ActionSave } from "../../models/saves";
import type { ShownRoll } from "../../models/tableRoll";
import { roll } from "../dice/diceStore";
import { criticalFormula } from "../../rules/core/attacks";
import { convertDistances, useDistanceUnits } from "../units";

const ABILITIES = ["FUE", "DES", "CON", "INT", "SAB", "CAR"];
const abilityShort: Record<ActionSave["ability"], string> = {
  str: "FUE",
  dex: "DES",
  con: "CON",
  int: "INT",
  wis: "SAB",
  cha: "CAR",
};

// Dónde caen las tiradas: sin esto son locales (solo las ve quien tira).
export interface MonsterRollTarget {
  table: { id: string; name: string };
  secret: boolean; // oculta: solo el DM; a la vista: sale en "Tiradas de la mesa"
}

type RollKind = "attack" | "damage" | "other";
type RollFn = (formula: string, what: string, kind?: RollKind, detail?: string) => void;
// Una acción que pide salvación ("Aliento de fuego: DES CD 21"), con su daño si lo tiene.
export type AskSaveFn = (action: string, save: ActionSave, damage: { formula: string; type: string } | null) => void;

interface MonsterCardProps {
  monster: Monster;
  children?: ReactNode; // acciones extra (agregar a la iniciativa)
  rollTarget?: MonsterRollTarget | null;
  displayName?: string; // "Goblin 2" en la iniciativa
  targetName?: string | null; // a quién ataca: va en la etiqueta ("Cimitarra → Mago")
  // detail: para el daño, su fórmula y tipo ("1d6+2 cortante")
  onRolled?: (kind: RollKind, what: string, result: ShownRoll, detail: string) => void;
  header?: ReactNode; // va arriba de las acciones (elegir objetivo)
  onAskSave?: AskSaveFn; // en la iniciativa: pedir esa salvación a los jugadores
}

// Bloque de estadísticas de un monstruo, con botones para tirar sus ataques y daños.
export default function MonsterCard({
  monster,
  children,
  rollTarget = null,
  displayName,
  targetName = null,
  onRolled,
  header,
  onAskSave,
}: MonsterCardProps) {
  const units = useDistanceUnits();
  const text = (value: string) => convertDistances(value, units);
  const who = displayName ?? monster.name;
  // La acción cuyo último ataque fue crítico (20 natural): su siguiente daño tira el doble de dados.
  const [critical, setCritical] = useState<string | null>(null);
  const rollFor: RollFn = (formula, what, kind = "other", detail = "") => {
    const action = what.replace(/ \(daño\)$/, "");
    const isCritical = kind === "damage" && critical === action;
    const finalFormula = isCritical ? criticalFormula(formula) : formula;
    const shownWhat = isCritical ? `${action} (daño crítico)` : what;
    const label = kind === "other" || !targetName ? shownWhat : `${shownWhat} → ${targetName}`;
    if (isCritical) setCritical(null);
    void roll(
      rollTarget
        ? {
            formula: finalFormula,
            label,
            characterName: who,
            table: rollTarget.table,
            secret: rollTarget.secret,
            online: true,
          }
        : { formula: finalFormula, label: `${who} · ${label}` },
    ).then((result) => {
      if (!result) return;
      if (kind === "attack") setCritical(result.result.natural === 20 ? action : null);
      const shownDetail = isCritical ? detail.replace(formula, finalFormula) : detail;
      onRolled?.(kind, shownWhat, result, shownDetail);
    });
  };

  const lines: [string, string | undefined][] = [
    ["Tiradas de salvación", monster.saves],
    ["Habilidades", monster.skills],
    ["Vulnerabilidades al daño", monster.vulnerabilities],
    ["Resistencias al daño", monster.resistances],
    ["Inmunidades al daño", monster.immunities],
    ["Inmunidades a estados", monster.conditionImmunities],
    ["Sentidos", monster.senses],
    ["Idiomas", monster.languages],
  ];

  return (
    <article className="monster-card">
      <header className="monster-head">
        <h3>{monster.name}</h3>
        <p className="monster-meta">
          {monster.swarm ? `Enjambre ${monster.size} de bestias` : `${monster.type} ${monster.size}`}
          {monster.tags ? ` (${monster.tags})` : ""}, {monster.alignment}
        </p>
      </header>

      <div className="monster-rule" />
      <p>
        <strong>Clase de Armadura</strong> {monster.ac}
        {monster.acNote && ` (${monster.acNote})`}
      </p>
      <p>
        <strong>Puntos de golpe</strong> {monster.hp}
        {monster.hpFormula && (
          <>
            {" "}
            (
            <button type="button" className="roll-chip" onClick={() => rollFor(monster.hpFormula!, "Puntos de golpe")}>
              {monster.hpFormula}
            </button>
            )
          </>
        )}
      </p>
      <p>
        <strong>Velocidad</strong> {text(monster.speed)}
      </p>
      <p>
        <strong>Iniciativa</strong>{" "}
        <button
          type="button"
          className="roll-chip"
          onClick={() => rollFor(`1d20${formatModifier(monsterInitiative(monster))}`, "Iniciativa")}
        >
          {formatModifier(monsterInitiative(monster))}
        </button>
      </p>

      <div className="monster-rule" />
      <dl className="monster-abilities">
        {ABILITIES.map((label, index) => {
          const score = monster.abilities[index];
          const mod = formatModifier(abilityModifier(score));
          return (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <button
                  type="button"
                  className="roll-chip"
                  title={`Prueba de ${label}`}
                  onClick={() => rollFor(`1d20${mod}`, `Prueba de ${label}`)}
                >
                  {score} ({mod})
                </button>
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="monster-rule" />

      {lines
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <p key={label}>
            <strong>{label}</strong> {text(value!)}
          </p>
        ))}
      <p>
        <strong>Desafío</strong> {monster.cr} ({monster.xp.toLocaleString("es-MX")} PX)
      </p>

      {children}
      {header}

      <EntryList entries={monster.traits} rollFor={rollFor} onAskSave={onAskSave} critical={critical} />
      <Section title="Acciones" entries={monster.actions} rollFor={rollFor} onAskSave={onAskSave} critical={critical} />
      <Section
        title="Acciones adicionales"
        entries={monster.bonusActions}
        rollFor={rollFor}
        onAskSave={onAskSave}
        critical={critical}
      />
      <Section
        title="Reacciones"
        entries={monster.reactions}
        rollFor={rollFor}
        onAskSave={onAskSave}
        critical={critical}
      />
      {monster.legendary && (
        <section>
          <h4 className="monster-section">Acciones legendarias</h4>
          {monster.legendaryIntro && <p>{text(monster.legendaryIntro)}</p>}
          <EntryList entries={monster.legendary} rollFor={rollFor} onAskSave={onAskSave} critical={critical} />
        </section>
      )}
    </article>
  );
}

function Section({
  title,
  entries,
  rollFor,
  onAskSave,
  critical,
}: {
  title: string;
  entries?: MonsterEntry[];
  rollFor: RollFn;
  onAskSave?: AskSaveFn;
  critical: string | null;
}) {
  if (!entries?.length) return null;
  return (
    <section>
      <h4 className="monster-section">{title}</h4>
      <EntryList entries={entries} rollFor={rollFor} onAskSave={onAskSave} critical={critical} />
    </section>
  );
}

function EntryList({
  entries,
  rollFor,
  onAskSave,
  critical,
}: {
  entries?: MonsterEntry[];
  rollFor: RollFn;
  onAskSave?: AskSaveFn;
  critical: string | null; // acción con crítico pendiente
}) {
  const units = useDistanceUnits();
  if (!entries?.length) return null;
  return (
    <>
      {entries.map((entry) => {
        const rolls = actionRolls(entry.text);
        const save = onAskSave ? parseActionSave(entry.text) : null;
        const firstDamage = rolls.find((item) => item.kind === "damage");
        const [first, ...rest] = convertDistances(entry.text, units).split(/\n{2,}/);
        return (
          <div key={entry.name} className="monster-entry">
            <p>
              <strong>
                <em>{entry.name}.</em>
              </strong>{" "}
              {first}
            </p>
            {rest.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
            {(rolls.length > 0 || save) && (
              <div className="monster-rolls">
                {save && onAskSave && (
                  <button
                    type="button"
                    className="button small button-danger"
                    onClick={() =>
                      onAskSave(
                        entry.name,
                        save,
                        firstDamage
                          ? { formula: firstDamage.formula, type: firstDamage.label.split(" ").slice(1).join(" ") }
                          : null,
                      )
                    }
                  >
                    Pedir salvación ({abilityShort[save.ability]} CD {save.dc})
                  </button>
                )}
                {rolls.map((item, index) => (
                  <button
                    key={index}
                    type="button"
                    className={`button small ${item.kind === "attack" || critical === entry.name ? "button-primary" : ""}`}
                    onClick={() =>
                      rollFor(
                        item.formula,
                        `${entry.name}${item.kind === "attack" ? "" : " (daño)"}`,
                        item.kind,
                        item.label,
                      )
                    }
                  >
                    {item.kind === "attack"
                      ? `Atacar ${item.label}`
                      : critical === entry.name
                        ? `💥 Crítico ${item.label.replace(item.formula, criticalFormula(item.formula))}`
                        : item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
