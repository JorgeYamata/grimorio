import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import RulesText from "./RulesText";
import SubclassPicker from "./SubclassPicker";
import { classesFor, featsFor, findClass, findFeat } from "../../content/characterOptions";
import type { ClassDefinition } from "../../content/srd/classes";
import { findSubclass } from "../../content/subclassOptions";
import { updateCharacter } from "../../db/characterRepository";
import { listCustomSubclasses } from "../../db/spellRepository";
import type { Ability, Character } from "../../models/character";
import type { CharacterStats } from "../../rules/characterStats";
import { multiclassRequirement } from "../../rules/core/effects";
import { featuresAtLevel } from "../../rules/core/classFeatures";
import { averageHitDieRoll } from "../../rules/core/hitDice";
import {
  applyLevelUp,
  hitPointGain,
  levelUpFeatures,
  validateAbilityImprovement,
  type LevelUpTarget,
} from "../../rules/core/levelUp";
import { ABILITIES } from "../../rules/core/skills";
import { abilityLabels, formatModifier } from "../labels";
import { convertDistances, useDistanceUnits } from "../units";

interface LevelUpWizardProps {
  character: Character;
  stats: CharacterStats;
  onDone: () => void;
}

function parseTarget(value: string): LevelUpTarget {
  return value.startsWith("new:")
    ? { kind: "new", classId: value.slice(4) }
    : { kind: "existing", classIndex: Number(value.slice("existing:".length)) };
}

export default function LevelUpWizard({ character, stats, onDone }: LevelUpWizardProps) {
  const [targetValue, setTargetValue] = useState("existing:0");
  const [hpMethod, setHpMethod] = useState<"average" | "roll">("average");
  const [roll, setRoll] = useState("");
  const [improvement, setImprovement] = useState<"asi" | "feat" | "">("");
  const [asiMode, setAsiMode] = useState<"plus2" | "plus1">("plus2");
  const [asiFirst, setAsiFirst] = useState<Ability | "">("");
  const [asiSecond, setAsiSecond] = useState<Ability | "">("");
  const [featId, setFeatId] = useState("");
  const [featBonus, setFeatBonus] = useState<Ability | "">("");
  const [subclass, setSubclass] = useState("");
  const customSubclasses = useLiveQuery(listCustomSubclasses, []) ?? [];
  const units = useDistanceUnits();
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const target = parseTarget(targetValue);
  const existing = target.kind === "existing" ? character.classes[target.classIndex] : undefined;
  const definition = findClass(character.edition, target.kind === "new" ? target.classId : existing?.classId);
  const className = existing?.name ?? definition?.name ?? "";
  const newClassLevel = existing ? existing.level + 1 : 1;
  const hitDie = existing?.hitDie ?? definition?.hitDie ?? 8;
  const features = levelUpFeatures(definition, newClassLevel, character.edition);
  const needsImprovement = features.abilityImprovement || features.epicBoon;
  // La subclase que tendrá: la que ya tiene, la que elige ahora o (si no elige) la del SRD.
  const subclassName =
    existing?.subclass || (features.subclass ? subclass.trim() || definition?.srdSubclass || "" : "");
  const srdSubclass = findSubclass(definition?.id ?? null, character.edition, subclassName, customSubclasses);
  const newClassFeatures = [
    ...featuresAtLevel(definition?.id ?? null, character.edition, newClassLevel)
      .filter((feature) => !feature.subclass)
      .map((feature) => ({ name: feature.name, text: feature.summary })),
    ...(srdSubclass?.features ?? [])
      .filter((feature) => feature.level === newClassLevel)
      .map((feature) => ({ name: feature.name, text: `Rasgo de ${srdSubclass?.name}. Léelo completo en Rasgos.` })),
  ];

  const conModifier = stats.modifiers.con;
  const average = averageHitDieRoll(hitDie);
  const rollValue = Number(roll);
  const hpGain = hitPointGain(hpMethod === "average" ? average : rollValue || 0, conModifier);

  // Requisitos de multiclase: se avisan pero no bloquean, por si tu mesa usa reglas de la casa.
  const warnings: string[] = [];
  if (target.kind === "new" && definition) {
    const definitions = [
      definition,
      ...character.classes
        .map((characterClass) => findClass(character.edition, characterClass.classId))
        .filter((entry): entry is ClassDefinition => entry !== undefined),
    ];
    for (const entry of definitions) {
      const result = multiclassRequirement(entry, stats.abilityScores);
      if (!result.ok) {
        const joiner = entry.primaryAbilities.mode === "any" ? " o " : " y ";
        warnings.push(
          `${entry.name}: la regla pide 13 o más en ${result.missing.map((ability) => abilityLabels[ability].long).join(joiner)}.`,
        );
      }
    }
  }

  const featOptions = featsFor(character.edition).filter(
    (feat) => (features.epicBoon || feat.category !== "epic") && !feat.id.endsWith("ability-score-improvement"),
  );
  const feat = findFeat(featId);

  async function confirm() {
    const problems: string[] = [];
    if (hpMethod === "roll" && (!Number.isInteger(rollValue) || rollValue < 1 || rollValue > hitDie)) {
      problems.push(`La tirada del d${hitDie} debe ser un número entre 1 y ${hitDie}.`);
    }
    if (target.kind === "new" && !definition) problems.push("Elige la clase nueva.");

    let abilityIncreases: { ability: Ability; value: number }[] = [];
    let chosenFeat = null;

    if (needsImprovement && improvement === "") {
      problems.push("Elige si quieres una mejora de característica o una dote.");
    }

    if (needsImprovement && improvement === "asi" && (asiFirst === "" || (asiMode === "plus1" && asiSecond === ""))) {
      problems.push(
        asiMode === "plus2" ? "Elige qué característica sube +2." : "Elige las dos características que suben +1.",
      );
    } else if (needsImprovement && improvement === "asi" && asiFirst !== "") {
      const second = asiSecond === "" ? asiFirst : asiSecond;
      abilityIncreases =
        asiMode === "plus2"
          ? [{ ability: asiFirst, value: 2 }]
          : [
              { ability: asiFirst, value: 1 },
              { ability: second, value: 1 },
            ];
      const problem = validateAbilityImprovement(abilityIncreases, stats.abilityScores);
      if (problem) problems.push(problem);
    }

    if (needsImprovement && improvement === "feat") {
      if (!feat) problems.push("Elige una dote.");
      chosenFeat = feat ?? null;
      if (featBonus) {
        const cap = feat?.category === "epic" ? 30 : 20;
        if (stats.abilityScores[featBonus] + 1 > cap) problems.push(`Ninguna característica puede pasar de ${cap}.`);
        abilityIncreases = [{ ability: featBonus, value: 1 }];
      }
    }

    if (problems.length > 0) {
      setErrors(problems);
      return;
    }

    setSaving(true);
    try {
      const changes = applyLevelUp(character, {
        target,
        hpGain,
        abilityIncreases,
        feat: chosenFeat,
        subclass: features.subclass ? subclass.trim() || definition?.srdSubclass || null : null,
      });
      // Si la subida fue un hito del DM, se gasta una de las disponibles.
      const usedMilestone = character.dmTable?.levelMode === "milestone" && (character.levelUpsAvailable ?? 0) > 0;
      await updateCharacter(
        character.id,
        usedMilestone ? { ...changes, levelUpsAvailable: (character.levelUpsAvailable ?? 0) - 1 } : changes,
      );
      onDone();
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "No se pudo subir de nivel."]);
      setSaving(false);
    }
  }

  return (
    <div className="form level-up">
      <div className="wizard-step">
        <h3>1. ¿Qué clase sube?</h3>
        <select
          value={targetValue}
          aria-label="Clase que sube de nivel"
          onChange={(e) => {
            setTargetValue(e.target.value);
            setErrors([]);
          }}
        >
          {character.classes.map((characterClass, index) => (
            <option key={index} value={`existing:${index}`}>
              {characterClass.name}: nivel {characterClass.level} → {characterClass.level + 1}
            </option>
          ))}
          {classesFor(character.edition)
            .filter((option) => !character.classes.some((characterClass) => characterClass.classId === option.id))
            .map((option) => (
              <option key={option.id} value={`new:${option.id}`}>
                Multiclase: {option.name} (nivel 1)
              </option>
            ))}
        </select>
        {warnings.map((warning) => (
          <p key={warning} className="field-error">
            {warning}
          </p>
        ))}
        {newClassFeatures.length > 0 && (
          <div className="hint">
            <strong>Rasgos nuevos en el nivel {newClassLevel}:</strong>
            <ul className="new-features">
              {newClassFeatures.map((feature) => (
                <li key={feature.name}>
                  <strong>{feature.name}:</strong> {convertDistances(feature.text, units)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {target.kind === "new" && (
          <p className="hint">
            Al entrar a una clase nueva no obtienes sus salvaciones. Las demás competencias de multiclase agrégalas a
            mano en Atributos.
          </p>
        )}
      </div>

      <div className="wizard-step">
        <h3>2. Puntos de golpe</h3>
        <div className="checkbox-row">
          <label className="checkbox">
            <input type="radio" checked={hpMethod === "average"} onChange={() => setHpMethod("average")} />
            Promedio ({average} del d{hitDie})
          </label>
          <label className="checkbox">
            <input type="radio" checked={hpMethod === "roll"} onChange={() => setHpMethod("roll")} />
            Tirada
          </label>
          {hpMethod === "roll" && (
            <input
              type="number"
              min={1}
              max={hitDie}
              value={roll}
              placeholder={`1–${hitDie}`}
              aria-label={`Resultado del d${hitDie}`}
              className="small-input"
              onChange={(e) => setRoll(e.target.value)}
            />
          )}
        </div>
        <p className="hint">
          Ganas <strong>{hpGain} PG</strong> (dado {formatModifier(conModifier)} de Constitución, mínimo 1).
        </p>
      </div>

      {needsImprovement && (
        <div className="wizard-step">
          <h3>3. {features.epicBoon ? "Don épico o dote" : "Mejora de característica o dote"}</h3>
          <div className="checkbox-row">
            <label className="checkbox">
              <input type="radio" checked={improvement === "asi"} onChange={() => setImprovement("asi")} />
              Mejora de característica
            </label>
            <label className="checkbox">
              <input type="radio" checked={improvement === "feat"} onChange={() => setImprovement("feat")} />
              {features.epicBoon ? "Don épico u otra dote" : "Dote"}
            </label>
          </div>

          {improvement === "" && <p className="hint">Elige una opción. Nada se aplica hasta que la elijas.</p>}

          {improvement === "asi" && (
            <div className="spell-search">
              <select
                value={asiMode}
                aria-label="Reparto"
                onChange={(e) => setAsiMode(e.target.value as "plus2" | "plus1")}
              >
                <option value="plus2">+2 a una característica</option>
                <option value="plus1">+1 a dos características</option>
              </select>
              <select
                value={asiFirst}
                aria-label="Primera característica"
                onChange={(e) => setAsiFirst(e.target.value as Ability | "")}
              >
                <option value="">Elige característica…</option>
                {ABILITIES.map((ability) => (
                  <option key={ability} value={ability}>
                    {abilityLabels[ability].long} ({stats.abilityScores[ability]})
                  </option>
                ))}
              </select>
              {asiMode === "plus1" && (
                <select
                  value={asiSecond}
                  aria-label="Segunda característica"
                  onChange={(e) => setAsiSecond(e.target.value as Ability | "")}
                >
                  <option value="">Elige característica…</option>
                  {ABILITIES.map((ability) => (
                    <option key={ability} value={ability}>
                      {abilityLabels[ability].long} ({stats.abilityScores[ability]})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {improvement === "feat" && (
            <>
              <div className="spell-search">
                <select value={featId} aria-label="Dote" onChange={(e) => setFeatId(e.target.value)}>
                  <option value="">Elige una dote…</option>
                  {featOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
                <select
                  value={featBonus}
                  aria-label="Aumento de la dote"
                  onChange={(e) => setFeatBonus(e.target.value as Ability | "")}
                >
                  <option value="">Sin aumento</option>
                  {ABILITIES.map((ability) => (
                    <option key={ability} value={ability}>
                      +1 {abilityLabels[ability].long}
                    </option>
                  ))}
                </select>
              </div>
              {feat && (
                <details className="feat-text">
                  <summary>{feat.description}</summary>
                  <RulesText text={feat.text} />
                </details>
              )}
              <p className="hint">Si la dote da +1 a una característica, elígela en el segundo selector.</p>
            </>
          )}
        </div>
      )}

      {features.subclass && (
        <div className="wizard-step">
          <h3>{needsImprovement ? "4" : "3"}. Subclase</h3>
          <p className="hint">
            En este nivel {className} elige subclase. Toca una para ver sus rasgos.
            {!subclass && ` Si no eliges, se usa la del SRD: ${definition?.srdSubclass}.`}
          </p>
          {definition ? (
            <SubclassPicker
              key={definition.id}
              classId={definition.id}
              className={className}
              edition={character.edition}
              value={subclass}
              customSubclasses={customSubclasses}
              onChoose={setSubclass}
            />
          ) : (
            <input
              value={subclass}
              placeholder="Nombre de la subclase"
              aria-label="Subclase"
              onChange={(e) => setSubclass(e.target.value)}
            />
          )}
        </div>
      )}

      <p className="hint">
        Se actualizan solos: bonificador por competencia, espacios de conjuro y dados de golpe. Los rasgos nuevos de tu
        clase en este nivel consúltalos en tu manual y agrégalos en la pestaña Dotes si quieres tenerlos a la vista.
      </p>

      {errors.length > 0 && (
        <ul className="form-errors">
          {errors.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      )}

      <div className="form-actions">
        <button type="button" className="button" onClick={onDone}>
          Cancelar
        </button>
        <button type="button" className="button button-primary" disabled={saving} onClick={() => void confirm()}>
          {saving ? "Guardando…" : `Subir ${className} a nivel ${newClassLevel}`}
        </button>
      </div>
    </div>
  );
}
