import { useState, type ReactNode } from "react";
import type { Spell } from "../../models/spell";
import { componentsLabel, schoolLabels, spellClassLabels, spellLevelLabel } from "../spellLabels";
import { convertDistances, useDistanceUnits } from "../units";

interface SpellCardProps {
  spell: Spell;
  actions?: ReactNode; // controles dentro de la tarjeta abierta (lanzar, quitar…)
  aside?: ReactNode; // algo visible junto al título aunque la tarjeta esté cerrada
}

export default function SpellCard({ spell, actions, aside }: SpellCardProps) {
  const [open, setOpen] = useState(false);
  const units = useDistanceUnits();

  return (
    <article className="spell-card">
      <div className="spell-top">
        <button type="button" className="spell-header" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="spell-name">{spell.name}</span>
          <span className="spell-tags">
            <span className="muted">
              {spellLevelLabel(spell.level)} · {schoolLabels[spell.school]}
            </span>
            {spell.concentration && (
              <span className="item-tag" title="Concentración">
                C
              </span>
            )}
            {spell.ritual && (
              <span className="item-tag" title="Ritual">
                R
              </span>
            )}
            <span className={`edition-badge edition-${spell.edition}`}>{spell.edition}</span>
          </span>
        </button>
        {aside && <div className="spell-aside">{aside}</div>}
      </div>

      {open && (
        <div className="spell-body">
          <dl className="spell-stats">
            <div>
              <dt>Tiempo</dt>
              <dd>{spell.castingTime}</dd>
            </div>
            <div>
              <dt>Alcance</dt>
              <dd>{convertDistances(spell.range, units)}</dd>
            </div>
            <div>
              <dt>Componentes</dt>
              <dd>{componentsLabel(spell.components)}</dd>
            </div>
            <div>
              <dt>Duración</dt>
              <dd>{spell.duration}</dd>
            </div>
          </dl>
          {convertDistances(spell.description, units)
            .split(/\n{2,}/)
            .map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          {spell.higherLevels && (
            <p>
              <strong>{spell.level === 0 ? "Mejora de truco." : "A niveles superiores."}</strong>{" "}
              {convertDistances(spell.higherLevels, units)}
            </p>
          )}
          <p className="hint">
            Clases: {spell.classes.map((spellClass) => spellClassLabels[spellClass]).join(", ")} · Fuente:{" "}
            {spell.source}
          </p>
          {actions}
        </div>
      )}
    </article>
  );
}
