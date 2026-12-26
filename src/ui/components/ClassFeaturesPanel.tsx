import { useLiveQuery } from "dexie-react-hooks";
import { listCustomSubclasses } from "../../db/spellRepository";
import type { Character } from "../../models/character";
import { classFeatureGroups } from "../../rules/core/classFeatures";
import { convertDistances, useDistanceUnits } from "../units";
import RulesText from "./RulesText";

// Rasgos de clase obtenidos hasta el nivel actual, y un adelanto del siguiente nivel.
export default function ClassFeaturesPanel({ character }: { character: Character }) {
  const customSubclasses = useLiveQuery(listCustomSubclasses, []) ?? [];
  const groups = classFeatureGroups(character.classes, character.edition, customSubclasses);
  const custom = character.classes.filter((characterClass) => !characterClass.classId);
  const units = useDistanceUnits(); // los resúmenes vienen en pies; se pasan a metros si así lo eligió

  return (
    <section className="panel">
      <h2>Rasgos de clase</h2>
      {groups.map((group) => (
        <div key={group.classIndex} className="class-features">
          <h3>
            {group.className} {group.classLevel}
            {group.subclass && <span className="muted"> · {group.subclass}</span>}
          </h3>
          <ul className="feat-list">
            {group.features.map((feature, index) => (
              <li key={`${feature.level}-${index}`} className="feat-item">
                <div>
                  <strong>{feature.name}</strong> <span className="item-tag">Nivel {feature.level}</span>
                  <p>
                    {convertDistances(
                      feature.subclass && group.subclass
                        ? `${feature.summary} Revisa los rasgos de ${group.subclass}.`
                        : feature.summary,
                      units,
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {group.subclassFeatures.length > 0 && (
            <>
              <h4 className="subclass-heading">{group.subclass}</h4>
              <ul className="feat-list">
                {group.subclassFeatures.map((feature) => (
                  <li key={`${feature.level}-${feature.name}`} className="feat-item">
                    <details className="subclass-feature">
                      <summary>
                        <strong>{feature.name}</strong> <span className="item-tag">Nivel {feature.level}</span>
                      </summary>
                      <RulesText text={feature.description} />
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
          {group.upcoming.length + group.subclassUpcoming.length > 0 && (
            <p className="hint">
              En el nivel {group.classLevel + 1}:{" "}
              {[...group.upcoming, ...group.subclassUpcoming].map((feature) => feature.name).join(", ")}.
            </p>
          )}
        </div>
      ))}
      {custom.length > 0 && (
        <p className="hint">
          {custom.map((characterClass) => characterClass.name).join(", ")}: es una clase escrita a mano, así que la app
          no conoce sus rasgos. Puedes anotarlos abajo como dotes o rasgos personalizados.
        </p>
      )}
      {groups.length === 0 && custom.length === 0 && <p className="muted">Sin rasgos de clase.</p>}
      <p className="hint">
        Los rasgos de clase son resúmenes. Si tu subclase es la del SRD o viene en un paquete, sus rasgos salen
        completos (toca uno para leerlo); si la escribiste a mano, anótalos aparte.
      </p>
    </section>
  );
}
