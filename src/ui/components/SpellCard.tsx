import { useState, type ReactNode } from "react";
import type { Spell } from "../../models/spell";
import { componentsLabel, schoolLabels, spellClassLabels, spellLevelLabel } from "../spellLabels";

interface SpellCardProps {
  spell: Spell;
  actions?: ReactNode; // botones extra, p. ej. "Agregar a mi libro" (Etapa 6.3)
}

export default function SpellCard({ spell, actions }: SpellCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <article className="spell-card">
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

      {open && (
        <div className="spell-body">
          <dl className="spell-stats">
            <div>
              <dt>Tiempo</dt>
              <dd>{spell.castingTime}</dd>
            </div>
            <div>
              <dt>Alcance</dt>
              <dd>{spell.range}</dd>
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
          <p>{spell.description}</p>
          {spell.higherLevels && (
            <p>
              <strong>A niveles superiores.</strong> {spell.higherLevels}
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