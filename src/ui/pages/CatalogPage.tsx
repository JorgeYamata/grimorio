import { useState } from "react";
import { Link } from "react-router";
import { isCustomSpell } from "../../content/spellCatalog";
import { emptySpellFilters, filterSpells, type SpellFilters } from "../../content/spellFilters";
import { countCharactersUsingSpell, deleteCustomSpell } from "../../db/spellRepository";
import { spellClassSchema, spellSchoolSchema, type Spell, type SpellClass, type SpellSchool } from "../../models/spell";
import CustomSpellForm from "../components/CustomSpellForm";
import SpellCard from "../components/SpellCard";
import { useSpellCatalog } from "../hooks/useSpellCatalog";
import { schoolLabels, spellClassLabels, spellLevelLabel } from "../spellLabels";

const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export default function CatalogPage() {
  const catalog = useSpellCatalog();
  const [filters, setFilters] = useState<SpellFilters>(emptySpellFilters);
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [editing, setEditing] = useState<Spell | "new" | null>(null);

  const source = onlyCustom ? catalog.all.filter(isCustomSpell) : catalog.all;
  const results = filterSpells(source, filters);

  const update = (changes: Partial<SpellFilters>) => setFilters({ ...filters, ...changes });

  function openForm(target: Spell | "new") {
    setEditing(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(spell: Spell) {
    const users = await countCharactersUsingSpell(spell.id);
    const warning =
      users > 0
        ? ` ${users} personaje${users === 1 ? " lo tiene" : "s lo tienen"} en su libro; ahí aparecerá como "no encontrado" y se podrá quitar.`
        : "";
    if (!window.confirm(`¿Eliminar "${spell.name}"?${warning}`)) return;
    await deleteCustomSpell(spell.id);
  }

  return (
    <section className="catalog">
      <div className="page-title">
        <h1>Catálogo de hechizos</h1>
        <div className="page-title-actions">
          <Link to="/bestiario" className="button">
            Bestiario
          </Link>
          <Link to="/subclases" className="button">
            Mis subclases
          </Link>
          <button type="button" className="button" onClick={() => openForm("new")}>
            + Nuevo hechizo
          </button>
        </div>
      </div>

      {editing && (
        <CustomSpellForm
          key={editing === "new" ? "new" : editing.id}
          spell={editing === "new" ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      )}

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
            onChange={(event) => update({ level: event.target.value === "all" ? "all" : Number(event.target.value) })}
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
          <label className="checkbox">
            <input type="checkbox" checked={onlyCustom} onChange={(event) => setOnlyCustom(event.target.checked)} />
            Solo personalizados
          </label>
        </div>

        <button
          type="button"
          className="button small"
          onClick={() => {
            setFilters(emptySpellFilters);
            setOnlyCustom(false);
          }}
        >
          Limpiar filtros
        </button>
      </div>

      <p className="muted">
        {results.length} de {catalog.all.length} hechizos
      </p>

      {results.length === 0 ? (
        <p className="muted">Ningún hechizo coincide con los filtros.</p>
      ) : (
        <div className="spell-list">
          {results.map((spell) => (
            <SpellCard
              key={spell.id}
              spell={spell}
              aside={
                isCustomSpell(spell) ? (
                  <div className="spell-aside-buttons">
                    <button type="button" className="button small" onClick={() => openForm(spell)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="button small button-danger"
                      aria-label={`Eliminar ${spell.name}`}
                      onClick={() => void handleDelete(spell)}
                    >
                      ✕
                    </button>
                  </div>
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      <p className="hint">
        Muestra inicial basada en el SRD 5.1 y el SRD 5.2.1 (CC-BY-4.0). Las descripciones del SRD son resúmenes. Tus
        hechizos personalizados y los de tus paquetes de contenido se guardan en este dispositivo y, si iniciaste
        sesión, en tu cuenta (solo los ves tú).
      </p>
    </section>
  );
}
