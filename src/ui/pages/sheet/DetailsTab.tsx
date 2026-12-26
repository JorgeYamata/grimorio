import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { useOutletContext } from "react-router";
import {
  backgroundsFor,
  classesFor,
  findBackground,
  findClass,
  findSpecies,
  matchClassId,
  speciesFor,
} from "../../../content/characterOptions";
import { updateCharacter } from "../../../db/characterRepository";
import { listCustomSubclasses } from "../../../db/spellRepository";
import {
  casterTypeSchema,
  type Ability,
  type CasterType,
  type Character,
  type CharacterClass,
  type HitDie,
} from "../../../models/character";
import { replaceBonusesFromSource } from "../../../models/traits";
import { ABILITIES } from "../../../rules/core/skills";
import EditableField from "../../components/EditableField";
import SubclassPicker from "../../components/SubclassPicker";
import { abilityLabels, sizeLabels } from "../../labels";
import { casterTypeLabels } from "../../spellLabels";
import { formatSpeed, useDistanceUnits } from "../../units";

const CUSTOM = "__custom";
const hitDice: HitDie[] = [6, 8, 10, 12];

export default function DetailsTab() {
  const character = useOutletContext<Character>();
  const units = useDistanceUnits();
  const customSubclasses = useLiveQuery(listCustomSubclasses, []) ?? [];
  const [picking, setPicking] = useState<number | null>(null); // clase cuyo menú de subclases está abierto
  const save = (changes: Parameters<typeof updateCharacter>[1]) => updateCharacter(character.id, changes);

  const saveClass = (index: number, changes: Partial<CharacterClass>) =>
    save({ classes: character.classes.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)) });

  // Elegir una clase del catálogo llena sola su tipo de lanzador, su característica y su dado de golpe.
  function chooseClass(index: number, value: string) {
    if (value === CUSTOM) {
      void saveClass(index, { classId: null });
      return;
    }
    const definition = findClass(character.edition, value);
    if (!definition) return;
    void saveClass(index, {
      classId: definition.id,
      name: definition.name,
      casterType: definition.casterType,
      spellAbility: definition.spellAbility,
      hitDie: definition.hitDie,
    });
  }

  function removeClass(index: number) {
    const target = character.classes[index];
    if (!window.confirm(`¿Quitar los niveles de ${target.name}? Los PG máximos no se ajustan solos.`)) return;
    void save({ classes: character.classes.filter((_, i) => i !== index) });
  }

  // Cambiar de raza (2014) reemplaza sus aumentos de característica; también ajusta la velocidad.
  function chooseSpecies(value: string) {
    const withoutOld = character.abilityBonuses.filter((bonus) => bonus.source !== `Raza: ${character.species}`);
    if (value === CUSTOM) {
      void save({ speciesId: null, abilityBonuses: withoutOld });
      return;
    }
    const definition = findSpecies(value);
    if (!definition) return;
    void save({
      speciesId: definition.id,
      species: definition.name,
      combat: { ...character.combat, speed: definition.speed },
      abilityBonuses: replaceBonusesFromSource(withoutOld, `Raza: ${definition.name}`, definition.abilityBonuses),
    });
  }

  function chooseBackground(value: string) {
    if (value === CUSTOM) {
      void save({ backgroundId: null });
      return;
    }
    const definition = findBackground(value);
    if (definition) void save({ backgroundId: definition.id, background: definition.name });
  }

  // Si el máximo baja, la inspiración actual se ajusta para no pasarlo.
  const saveMaxInspiration = (max: number) =>
    save({
      houseRules: { ...character.houseRules, maxInspiration: max },
      inspiration: Math.min(character.inspiration, max),
    });

  const species = findSpecies(character.speciesId);
  const background = findBackground(character.backgroundId);

  return (
    <div className="form">
      <p className="hint">Los cambios se guardan solos al salir de cada campo.</p>

      <EditableField label="Nombre" value={character.name} onSave={(v) => save({ name: v })} />

      <section className="panel">
        <h2>{character.classes.length > 1 ? "Clases" : "Clase"}</h2>
        {character.classes.map((characterClass, index) => {
          const definition = findClass(character.edition, characterClass.classId);
          return (
            <div key={index} className="class-editor">
              <div className="edit-grid">
                <label className="field">
                  <span>Clase</span>
                  <select value={characterClass.classId ?? CUSTOM} onChange={(e) => chooseClass(index, e.target.value)}>
                    {classesFor(character.edition).map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                    <option value={CUSTOM}>Otra (personalizada)</option>
                  </select>
                </label>
                {!definition && (
                  <EditableField
                    label="Nombre de la clase"
                    value={characterClass.name}
                    onSave={(v) => saveClass(index, { name: v })}
                  />
                )}
                {definition ? (
                  <div className="field">
                    <span>Subclase</span>
                    <div className="subclass-current">
                      <strong className={characterClass.subclass ? "" : "muted"}>
                        {characterClass.subclass || "Sin elegir"}
                      </strong>
                      <button
                        type="button"
                        className="button small"
                        aria-expanded={picking === index}
                        onClick={() => setPicking((now) => (now === index ? null : index))}
                      >
                        {picking === index ? "Cerrar" : characterClass.subclass ? "Cambiar" : "Elegir"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <EditableField
                    label="Subclase"
                    value={characterClass.subclass}
                    onSave={(v) => saveClass(index, { subclass: v })}
                  />
                )}
                <EditableField
                  label={character.dmTable ? "Nivel (lo sube la XP de tu DM)" : "Nivel (corrección manual)"}
                  kind="number"
                  min={1}
                  disabled={character.dmTable !== null}
                  value={characterClass.level}
                  onSave={(v) => saveClass(index, { level: Number(v) })}
                />
              </div>

              {definition && picking === index && (
                <SubclassPicker
                  classId={definition.id}
                  className={definition.name}
                  edition={character.edition}
                  value={characterClass.subclass}
                  customSubclasses={customSubclasses}
                  onChoose={(name) => {
                    void saveClass(index, { subclass: name });
                    setPicking(null);
                  }}
                />
              )}
              {definition && picking === index && characterClass.subclass && (
                <button
                  type="button"
                  className="button small"
                  onClick={() => {
                    void saveClass(index, { subclass: "" });
                    setPicking(null);
                  }}
                >
                  Quitar la subclase
                </button>
              )}

              {!definition && findClass(character.edition, matchClassId(characterClass.name)) && (
                <div className="level-up-banner">
                  <p>
                    "{characterClass.name}" está escrita a mano. Enlázala al catálogo para que la app sepa su dado de
                    golpe, salvaciones, mejoras y subclase.
                  </p>
                  <button
                    type="button"
                    className="button"
                    onClick={() => chooseClass(index, matchClassId(characterClass.name) ?? CUSTOM)}
                  >
                    Usar {findClass(character.edition, matchClassId(characterClass.name))?.name} del catálogo
                  </button>
                </div>
              )}

              {definition ? (
                <p className="hint">
                  Dado de golpe d{definition.hitDie} · Lanzador: {casterTypeLabels[definition.casterType]}
                  {definition.spellAbility && ` (${abilityLabels[definition.spellAbility].long})`} · Subclase en nivel{" "}
                  {definition.subclassLevel} · {definition.source}
                </p>
              ) : (
                <div className="edit-grid">
                  <label className="field">
                    <span>Dado de golpe</span>
                    <select
                      value={characterClass.hitDie}
                      onChange={(e) => void saveClass(index, { hitDie: Number(e.target.value) as HitDie })}
                    >
                      {hitDice.map((die) => (
                        <option key={die} value={die}>
                          d{die}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Tipo de lanzador</span>
                    <select
                      value={characterClass.casterType}
                      onChange={(e) => void saveClass(index, { casterType: e.target.value as CasterType })}
                    >
                      {casterTypeSchema.options.map((casterType) => (
                        <option key={casterType} value={casterType}>
                          {casterTypeLabels[casterType]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Característica para conjuros</span>
                    <select
                      value={characterClass.spellAbility ?? ""}
                      onChange={(e) =>
                        void saveClass(index, {
                          spellAbility: e.target.value === "" ? null : (e.target.value as Ability),
                        })
                      }
                    >
                      <option value="">Ninguna</option>
                      {ABILITIES.map((ability) => (
                        <option key={ability} value={ability}>
                          {abilityLabels[ability].long}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {character.classes.length > 1 && (
                <button type="button" className="button small button-danger" onClick={() => removeClass(index)}>
                  Quitar esta clase
                </button>
              )}
            </div>
          );
        })}
        <p className="hint">
          Para subir de nivel usa "Subir de nivel" en la pestaña Progreso: ahí se suman los PG y se eligen mejoras,
          dotes y subclase. Cambiar el nivel aquí no hace nada de eso; úsalo solo para corregir errores.
        </p>
      </section>

      <section className="panel">
        <h2>Origen</h2>
        <div className="edit-grid">
          <label className="field">
            <span>{character.edition === "2014" ? "Raza" : "Especie"}</span>
            <select value={character.speciesId ?? CUSTOM} onChange={(e) => chooseSpecies(e.target.value)}>
              {speciesFor(character.edition).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
              <option value={CUSTOM}>Otra (escribir)</option>
            </select>
          </label>
          {!species && <EditableField label="Nombre" value={character.species} onSave={(v) => save({ species: v })} />}
          <label className="field">
            <span>Trasfondo</span>
            <select value={character.backgroundId ?? CUSTOM} onChange={(e) => chooseBackground(e.target.value)}>
              {backgroundsFor(character.edition).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
              <option value={CUSTOM}>Otro (escribir)</option>
            </select>
          </label>
          {!background && (
            <EditableField
              label="Nombre del trasfondo"
              value={character.background}
              onSave={(v) => save({ background: v })}
            />
          )}
          <EditableField label="Alineamiento" value={character.alignment} onSave={(v) => save({ alignment: v })} />
        </div>
        {species && (
          <p className="hint">
            Tamaño {sizeLabels[species.size]} · Velocidad {formatSpeed(species.speed, units)}
            {species.note && ` · ${species.note}`}
          </p>
        )}
        {background && background.abilityOptions.length > 0 && (
          <p className="hint">Reparte los aumentos de este trasfondo en la pestaña Atributos.</p>
        )}
      </section>

      <EditableField
        label="Máximo de inspiración (por reglas es 1; súbelo si tu mesa lo permite)"
        kind="number"
        min={1}
        value={character.houseRules.maxInspiration}
        onSave={(v) => saveMaxInspiration(Number(v))}
      />

      <p className="muted">
        Reglas {character.edition}. La edición no se cambia después de crear el personaje, para no mezclar reglas. Para
        jugarlo con la otra edición, crea un personaje nuevo.
      </p>
    </div>
  );
}
