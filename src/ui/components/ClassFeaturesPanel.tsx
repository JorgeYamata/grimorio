import { getCustomSubclasses } from "../../content/customContent";
import type { Character } from "../../models/character";
import ClassChoicesPanel from "./ClassChoicesPanel";
import { classFeatureGroups } from "../../rules/core/classFeatures";
import { convertDistances, useDistanceUnits } from "../units";
import RulesText from "./RulesText";
import { useCloudState } from "../../cloud/cloudSync";
import type { SubclassEffect } from "../../models/subclass";
import { roll } from "../dice/diceStore";
import { useOnlineStatus } from "../pwa/connection";
import { describeSubclassEffect } from "../subclasses/subclassEffects";
import { D4Icon } from "../dice/D4Icon";

// Rasgos de clase obtenidos hasta el nivel actual, y un adelanto del siguiente nivel.
export default function ClassFeaturesPanel({ character }: { character: Character }) {
  // Las subclases del jugador las mantiene AppLayout (paquetes, mesa y asistente).
  const groups = classFeatureGroups(character.classes, character.edition, getCustomSubclasses());
  const custom = character.classes.filter((characterClass) => !characterClass.classId);
  const units = useDistanceUnits(); // los resúmenes vienen en pies; se pasan a metros si así lo eligió
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const rollThis = (formula: string, label: string) => void roll({ formula, label, character, online });

  return (
    <section className="panel">
      <h2>Rasgos de clase</h2>
      <ClassChoicesPanel character={character} />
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
                    <FeatureEffects
                      effects={(feature as { effects?: SubclassEffect[] }).effects ?? []}
                      roll={rollThis}
                    />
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

// Lo que hace el rasgo (subclases con efectos): la hoja ya lo aplica; aquí se ve qué es y, si tiene dados, se tiran.
function FeatureEffects({
  effects,
  roll: rollFormula,
}: {
  effects: SubclassEffect[];
  roll: (formula: string, label: string) => void;
}) {
  if (effects.length === 0) return null;
  return (
    <ul className="feature-effects">
      {effects.map((effect, index) => {
        const dice = effect.kind === "other" ? effect.dice : "";
        return (
          <li key={index}>
            <span className="effect-applied" title="La hoja lo aplica sola">
              ✦
            </span>{" "}
            {describeSubclassEffect(effect)}
            {dice && (
              <button
                type="button"
                className="roll-button small"
                onClick={() => rollFormula(dice, effect.kind === "other" ? effect.text : "Rasgo")}
              >
                <D4Icon size="1.05em" className="roll-icon" /> {dice}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
