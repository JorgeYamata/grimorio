import { useState } from "react";
import { SRD_SPELLS } from "../../content/srd/spells";
import { emptySpellFilters, filterSpells, type SpellFilters } from "../../content/spellFilters";
import { spellClassSchema, spellSchoolSchema, type SpellClass, type SpellSchool } from "../../models/spell";
import SpellCard from "../components/SpellCard";
import { schoolLabels, spellClassLabels, spellLevelLabel } from "../spellLabels";

const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export default function CatalogPage() {
  const [filters, setFilters] = useState<SpellFilters>(emptySpellFilters);
  const results = filterSpells(SRD_SPELLS, filters);

  const update = (changes: Partial<SpellFilters>) => setFilters({ ...filters, ...changes });

  return (
    <section className="catalog">
      <div className="page-title">
        <h1>Catálogo de hechizos</h1>
        <span className="muted">
          {results.length} de {SRD_SPELLS.length}
        </span>
      </div>

      <div className="panel filters">
        <label className="field filter-search">
          <span>Buscar</span>
          <input
            value={filters.text}
            placeholder="Nombre del hechizo"
            onChange={(event) => update({ text: event.target.value })}
          />
        </label>

        <label className="field">
          <span>Edición</span>
          <select
            value={filters.edition}
            onChange={(event) => update({ edition: event.target.value as SpellFilters["edition"] })}
          >
            <option value="all">Todas</option>
            <option value="2014">2014</option>
            <option value="2024">2024</option>
          </select>
        </label>

        <label className="field">
          <span>Nivel</span>
          <select
            value={String(filters.level)}
            onChange={(event) =>
              update({ level: event.target.value === "all" ? "all" : Number(event.target.value) })
            }
          >
            <option value="all">Todos</option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {spellLevelLabel(level)}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Clase</span>
          <select
            value={filters.spellClass}
            onChange={(event) => update({ spellClass: event.target.value as SpellClass | "all" })}
          >
            <option value="all">Todas</option>
            {spellClassSchema.options.map((spellClass) => (
              <option key={spellClass} value={spellClass}>
                {spellClassLabels[spellClass]}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Escuela</span>
          <select
            value={filters.school}
            onChange={(event) => update({ school: event.target.value as SpellSchool | "all" })}
          >
            <option value="all">Todas</option>
            {spellSchoolSchema.options.map((school) => (
              <option key={school} value={school}>
                {schoolLabels[school]}
              </option>
            ))}
          </select>
        </label>

        <div className="checkbox-row">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={filters.concentration}
              onChange={(event) => update({ concentration: event.target.checked })}
            />
            Concentración
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={filters.ritual}
              onChange={(event) => update({ ritual: event.target.checked })}
            />
            Ritual
          </label>
        </div>

        <button type="button" className="button small" onClick={() => setFilters(emptySpellFilters)}>
          Limpiar filtros
        </button>
      </div>

      {results.length === 0 ? (
        <p className="muted">Ningún hechizo coincide con los filtros.</p>
      ) : (
        <div className="spell-list">
          {results.map((spell) => (
            <SpellCard key={spell.id} spell={spell} />
          ))}
        </div>
      )}

      <p className="hint">
        Muestra inicial basada en el SRD 5.1 y el SRD 5.2.1 (CC-BY-4.0). Las descripciones son resúmenes; el
        catálogo se ampliará con paquetes de contenido.
      </p>
    </section>
  );
}