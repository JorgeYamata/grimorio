import { useState } from "react";
import { Link } from "react-router";
import { useCloudState } from "../../cloud/cloudSync";
import { updateCharacter } from "../../db/characterRepository";
import type { Character, CriticalRule, InventoryItem, Weapon } from "../../models/character";
import { updateItem } from "../../models/inventory";
import type { CharacterStats } from "../../rules/characterStats";
import { attackableWeapons, criticalFormula, unarmedStrike, weaponAttack, withBonus } from "../../rules/core/attacks";
import {
  attacksPerAction,
  martialArtsDie,
  monkUnarmedStrike,
  offHandDamageMod,
  styleBonus,
} from "../../rules/core/classCombat";
import SmitePanel from "./SmitePanel";
import { hasSacredWeapon, sacredWeaponBonus } from "../../rules/core/classTraits";
import { weaponEffects } from "../../rules/core/itemEffects";
import { classResources, resourceKey } from "../../rules/core/classFeatures";
import { canRecklessAttack, isRaging, martialAttack, rageDamage, type AttackExtra } from "../../rules/core/martial";
import {
  chosenMasteries,
  masteryCount,
  masteryDetail,
  masteryNames,
  weaponMasteryOf,
} from "../../rules/core/weaponMastery";
import { roll } from "../dice/diceStore";
import { noteDamageRoll, noteExtraDamage } from "../combat/attackTarget";
import AttackTargetPicker from "../combat/AttackTargetPicker";
import RollButton from "../dice/RollButton";
import { abilityLabels, damageTypeLabels, formatModifier } from "../labels";
import { useOnlineStatus } from "../pwa/connection";
import { D4Icon } from "../dice/D4Icon";

interface AttacksPanelProps {
  character: Character;
  stats: CharacterStats;
}

// Ataques del personaje: cada arma con su tirada de ataque, su daño y su crítico.
export default function AttacksPanel({ character, stats }: AttacksPanelProps) {
  const cloud = useCloudState();
  const online = useOnlineStatus() && cloud.userId !== null;
  const [twoHanded, setTwoHanded] = useState<Record<string, boolean>>({});
  const [reckless, setReckless] = useState(false); // Ataque temerario: dura el turno, no se guarda
  const [powerOn, setPowerOn] = useState<Record<string, boolean>>({}); // ataque poderoso por arma (−5/+10)
  const raging = isRaging(character);
  const weapons = attackableWeapons(character.inventory);
  // Armas guardadas antes de la 12.2 (sin datos de ataque) para avisar cómo completarlas.
  const withoutData = character.inventory.filter((item) => item.category === "weapon" && item.weapon === null);
  const unarmedBase = unarmedStrike(stats.modifiers, stats.proficiencyBonus);
  const unarmedMartial = martialAttack(character, { strength: true, ranged: false });
  const unarmed = {
    ...unarmedBase,
    attackBonus: unarmedBase.attackBonus + stats.attackBonus,
    damage: Math.max(1, unarmedBase.damage + stats.damageBonus + unarmedMartial.damageBonus),
  };
  const critOn = unarmedMartial.critOn;
  const monkDie = martialArtsDie(character);
  const monkStrike = monkDie ? monkUnarmedStrike(monkDie, stats.modifiers, stats.proficiencyBonus) : null;
  const perAction = attacksPerAction(character);
  const sacredBonus = sacredWeaponBonus(character, stats.modifiers.cha); // Arma sagrada: solo con armas
  const masteryMax = masteryCount(character);
  const mastered = chosenMasteries(character.inventory);
  const setMastery = (item: InventoryItem & { weapon: Weapon }, chosen: boolean) => {
    const mastery = weaponMasteryOf(character.edition, item);
    const inventory = updateItem(character.inventory, item.id, {
      weapon: { ...item.weapon, mastery, masteryChosen: chosen },
    });
    void updateCharacter(character.id, { inventory });
  };

  const critical = character.houseRules.critical;
  // Las tiradas de daño del arma: si tu último ataque impactó a tu objetivo, la bandeja ofrece aplicarlo.
  const rollThis = (formula: string, label: string) =>
    void roll({ formula, label, character, online }).then((result) => {
      if (!result) return;
      if (/^(Daño|Crítico|Mano torpe)/.test(label)) noteDamageRoll(character.id, result, label.startsWith("Crítico"));
      else if (/: \+|daño extra/.test(label)) noteExtraDamage(character.id, result, label.split(":")[0]);
    });
  const saveCritical = (rule: CriticalRule) =>
    void updateCharacter(character.id, { houseRules: { ...character.houseRules, critical: rule } });

  return (
    <section className="panel">
      <h2>Ataques</h2>
      <AttackTargetPicker characterId={character.id} />

      <label className="field critical-rule">
        <span>Golpes críticos</span>
        <select value={critical} onChange={(e) => saveCritical(e.target.value as CriticalRule)}>
          <option value="double">Doble de dados (reglas del manual)</option>
          <option value="maxPlusRoll">Un dado al máximo + uno tirado (regla de casa)</option>
        </select>
      </label>

      <MartialBar
        character={character}
        stats={stats}
        raging={raging}
        reckless={reckless}
        onReckless={setReckless}
        critOn={critOn}
      />

      {perAction > 1 && (
        <p className="hint">Ataque extra: haces {perAction} ataques cada vez que usas la acción de Atacar.</p>
      )}
      <SmitePanel character={character} stats={stats} online={online} />
      {character.combat.sacredWeapon && hasSacredWeapon(character) && (
        <div className="martial-bar">
          <span className="rage-status">
            ✨ Arma sagrada: {formatModifier(Math.max(1, stats.modifiers.cha))} a los ataques con armas (ya sumado)
          </span>
          <button
            type="button"
            className="button small"
            onClick={() => void updateCharacter(character.id, { combat: { ...character.combat, sacredWeapon: false } })}
          >
            Terminar
          </button>
        </div>
      )}

      {masteryMax > 0 && (
        <p className="hint">
          Maestría con armas: {mastered.length} de {masteryMax} armas elegidas. Márcalas abajo; al terminar un descanso
          largo puedes cambiar una.
        </p>
      )}

      <ul className="attack-list">
        {weapons.map((item) => {
          const base = weaponAttack(item.weapon, stats.modifiers, stats.proficiencyBonus);
          const martial = martialAttack(character, {
            strength: base.ability === "str",
            ranged: item.weapon.kind === "ranged",
            finesse: item.weapon.finesse,
          });
          const useTwoHands = Boolean(twoHanded[item.id] && item.weapon.versatile);
          const shape = {
            ranged: item.weapon.kind === "ranged",
            twoHanded: useTwoHands || /dos manos/i.test(item.properties),
            light: /ligera/i.test(item.properties),
          };
          const style = styleBonus(character, shape);
          // Dotes y objetos: daño extra, ataque poderoso y dados extra (p. ej. dotes de tus libros).
          const feats = weaponEffects(
            character,
            { ranged: shape.ranged, heavy: /pesada/i.test(item.properties) },
            stats.proficiencyBonus,
          );
          const power = feats.power && powerOn[item.id] ? feats.power : null;
          const attack = weaponAttack(item.weapon, stats.modifiers, stats.proficiencyBonus, {
            attack: stats.attackBonus + style.attack + (power?.attack ?? 0),
            damage: stats.damageBonus + martial.damageBonus + style.damage + feats.damage + (power?.damage ?? 0),
          });
          // Ataque con la mano torpe (arma ligera): sin el modificador de característica, salvo el estilo.
          const offHand =
            shape.light && attack.valid
              ? withBonus(
                  [item.weapon.damage, item.weapon.extraDice].filter(Boolean).join("+"),
                  offHandDamageMod(character, stats.modifiers[base.ability]) +
                    item.weapon.damageBonus +
                    stats.damageBonus +
                    martial.damageBonus,
                )
              : null;
          const damage = useTwoHands ? attack.versatileDamage! : attack.damage;
          const damageLabel = `${item.name} (${damageTypeLabels[item.weapon.damageType]})`;
          const criticalDamage = criticalFormula(damage, critical);
          const abilityMod = stats.modifiers[attack.ability];
          const mastery = masteryMax > 0 ? weaponMasteryOf(character.edition, item) : null;
          const masteryOn = Boolean(mastery && item.weapon.masteryChosen);
          const masteryFull =
            !masteryOn && !mastered.includes(item.name.trim().toLowerCase()) && mastered.length >= masteryMax;
          const masteryInfo =
            mastery &&
            masteryDetail(mastery, {
              abilityMod,
              proficiencyBonus: stats.proficiencyBonus,
              dice: [useTwoHands ? item.weapon.versatile : item.weapon.damage, item.weapon.extraDice]
                .filter(Boolean)
                .join("+"),
              damageType: item.weapon.damageType,
              abilityShort: abilityLabels[attack.ability].short,
            });
          return (
            <li key={item.id} className="attack-item">
              <div className="attack-name">
                <strong>{item.name}</strong>
                {item.equipped && <span className="item-tag">Equipada</span>}
                <p className="hint">
                  {abilityLabels[attack.ability].short}
                  {item.weapon.proficient ? " + competencia" : " (sin competencia)"}
                  {item.weapon.range && ` · alcance ${item.weapon.range}`}
                  {item.weapon.attackBonus !== 0 && ` · arma ${formatModifier(item.weapon.attackBonus)}`}
                  {stats.attackBonus !== 0 && ` · rasgos ${formatModifier(stats.attackBonus)}`}
                  {style.attack !== 0 && ` · estilo ${formatModifier(style.attack)}`}
                </p>
                {style.notes.length > 0 && <p className="hint">Estilo de combate: {style.notes.join(" · ")}.</p>}
                <p className="hint">
                  Daño: {useTwoHands ? item.weapon.versatile : item.weapon.damage} +{" "}
                  {abilityLabels[attack.ability].short} ({formatModifier(abilityMod)})
                  {item.weapon.damageBonus !== 0 && ` + arma (${formatModifier(item.weapon.damageBonus)})`}
                  {stats.damageBonus !== 0 && ` + rasgos (${formatModifier(stats.damageBonus)})`}
                  {martial.damageBonus !== 0 && ` + furia (${formatModifier(martial.damageBonus)})`}
                  {style.damage !== 0 && ` + estilo (${formatModifier(style.damage)})`}
                  {feats.damageNotes.length > 0 && ` + ${feats.damageNotes.join(" + ")}`}
                  {power && ` + ataque poderoso (+${power.damage})`}
                  {item.weapon.extraDice &&
                    ` + ${item.weapon.extraDice}${item.weapon.extraDamageType ? ` de ${damageTypeLabels[item.weapon.extraDamageType]}` : ""} (arma)`}
                </p>
                {feats.power && (
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={Boolean(powerOn[item.id])}
                      onChange={(e) => setPowerOn({ ...powerOn, [item.id]: e.target.checked })}
                    />
                    Ataque poderoso: {feats.power.attack} al ataque, +{feats.power.damage} al daño (
                    {feats.power.sources.join(", ")})
                  </label>
                )}
                {mastery && masteryInfo && (
                  <div className={masteryOn ? "mastery mastery-on" : "mastery"}>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={masteryOn}
                        disabled={masteryFull}
                        onChange={(e) => setMastery(item, e.target.checked)}
                      />
                      Maestría: {masteryNames[mastery]}
                      {masteryFull && " (ya elegiste todas)"}
                    </label>
                    {masteryOn && <p className="hint">{masteryInfo.text}.</p>}
                  </div>
                )}
              </div>

              {attack.valid ? (
                <div className="attack-actions">
                  <RollButton
                    label={`Ataque con ${item.name}`}
                    bonus={attack.attackBonus}
                    character={character}
                    test={{ kind: "attack", ability: attack.ability, reckless }}
                    caption="Ataque"
                    critOn={martial.critOn}
                  />
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(damage, `Daño de ${damageLabel}`)}
                  >
                    <D4Icon size="1.05em" className="roll-icon" /> Daño {damage}
                  </button>
                  <button
                    type="button"
                    className="roll-button"
                    onClick={() => rollThis(criticalDamage, `Crítico de ${damageLabel}`)}
                  >
                    💥 Crítico {criticalDamage}
                  </button>
                  <ExtraButtons extras={[...martial.extras, ...feats.extras]} roll={rollThis} />
                  {offHand && (
                    <button
                      type="button"
                      className="roll-button"
                      title="Ataque extra con la otra mano (arma ligera): sin tu modificador al daño salvo con el estilo Combate con dos armas"
                      onClick={() => rollThis(offHand, `Mano torpe: ${damageLabel}`)}
                    >
                      ✋ Mano torpe {offHand}
                    </button>
                  )}
                  {masteryOn && masteryInfo?.roll && (
                    <button
                      type="button"
                      className="roll-button"
                      title="Daño del segundo objetivo de Hender"
                      onClick={() =>
                        rollThis(masteryInfo.roll!.formula, `${masteryInfo.roll!.label} con ${damageLabel}`)
                      }
                    >
                      ⚔ Hender {masteryInfo.roll.formula}
                    </button>
                  )}
                  {masteryOn && masteryInfo?.flat !== null && masteryInfo?.flat !== undefined && (
                    <span className="muted">Si fallas: {masteryInfo.flat} de daño (Rozar)</span>
                  )}
                  {attack.versatileDamage && (
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={useTwoHands}
                        onChange={(e) => setTwoHanded({ ...twoHanded, [item.id]: e.target.checked })}
                      />
                      A dos manos
                    </label>
                  )}
                </div>
              ) : (
                <p className="field-error">Los dados de daño de esta arma no se entienden. Corrígelos en Inventario.</p>
              )}
            </li>
          );
        })}

        <li className="attack-item">
          <div className="attack-name">
            <strong>Golpe desarmado</strong>
            <p className="hint">
              {monkStrike
                ? `Artes marciales: ${abilityLabels[monkStrike.ability].short} + competencia · daño 1d${monkDie} + ${abilityLabels[monkStrike.ability].short}`
                : `FUE + competencia · daño fijo: 1 + FUE (${formatModifier(stats.modifiers.str)}), mínimo 1`}
            </p>
          </div>
          <div className="attack-actions">
            <RollButton
              label="Golpe desarmado"
              bonus={(monkStrike?.attackBonus ?? unarmedBase.attackBonus) + stats.attackBonus - sacredBonus}
              character={character}
              test={{ kind: "attack", ability: monkStrike?.ability ?? "str", reckless }}
              caption="Ataque"
              critOn={critOn}
            />
            {monkStrike ? (
              <>
                <button
                  type="button"
                  className="roll-button"
                  onClick={() =>
                    rollThis(withBonus(monkStrike.damage, stats.damageBonus), "Daño de golpe desarmado (contundente)")
                  }
                >
                  <D4Icon size="1.05em" className="roll-icon" /> Daño {withBonus(monkStrike.damage, stats.damageBonus)}
                </button>
                <button
                  type="button"
                  className="roll-button"
                  onClick={() =>
                    rollThis(
                      criticalFormula(withBonus(monkStrike.damage, stats.damageBonus), critical),
                      "Crítico de golpe desarmado",
                    )
                  }
                >
                  💥 Crítico {criticalFormula(withBonus(monkStrike.damage, stats.damageBonus), critical)}
                </button>
              </>
            ) : (
              <span className="muted">Daño: {unarmed.damage} contundente</span>
            )}
            <ExtraButtons extras={unarmedMartial.extras} roll={rollThis} />
          </div>
        </li>
      </ul>

      {stats.extraDamage.length > 0 && (
        <div className="extra-damage">
          <h3>Daño extra de tus rasgos</h3>
          <p className="hint">Tíralo y súmalo cuando se cumpla lo que dice el rasgo.</p>
          <div className="attack-actions">
            {stats.extraDamage.map((extra, index) => {
              const type = extra.damageType ? ` de ${damageTypeLabels[extra.damageType]}` : "";
              return (
                <button
                  key={index}
                  type="button"
                  className="roll-button"
                  title={extra.note || undefined}
                  onClick={() => rollThis(extra.dice, `${extra.source}: daño extra${type}`)}
                >
                  ＋ {extra.dice}
                  {type} · {extra.source}
                  {extra.note && ` (${extra.note})`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {withoutData.length > 0 && (
        <p className="hint">
          {withoutData.map((item) => item.name).join(", ")}: les faltan datos de ataque. Ábrelas en{" "}
          <Link to="../inventario">Inventario</Link> → Editar → "Agregar datos de ataque".
        </p>
      )}

      {weapons.length === 0 && (
        <p className="hint">
          Agrega armas en <Link to="../inventario">Inventario</Link> (hay un catálogo con todas las del SRD).
        </p>
      )}
      <p className="hint">
        Si el personaje está en una mesa, las tiradas se comparten. Los estilos de combate del catálogo (Tiro con arco,
        Duelo, Defensa, Combate con dos armas) ya se suman solos.
      </p>
    </section>
  );
}

function ExtraButtons({ extras, roll }: { extras: AttackExtra[]; roll: (formula: string, label: string) => void }) {
  return (
    <>
      {extras.map((extra) => (
        <button
          key={extra.label}
          type="button"
          className="roll-button"
          title={extra.note}
          onClick={() => roll(extra.dice, `${extra.label}: +${extra.dice}`)}
        >
          ＋ {extra.label} {extra.dice}
        </button>
      ))}
    </>
  );
}

// Furia y Ataque temerario del bárbaro, y el aviso del crítico ampliado del Campeón.
function MartialBar({
  character,
  stats,
  raging,
  reckless,
  onReckless,
  critOn,
}: {
  character: Character;
  stats: CharacterStats;
  raging: boolean;
  reckless: boolean;
  onReckless: (on: boolean) => void;
  critOn: number;
}) {
  const barbarian = character.classes.find((characterClass) => characterClass.classId === "barbarian");
  const rage = barbarian
    ? classResources(character, stats.modifiers, stats.proficiencyBonus).find(
        (status) => status.key === resourceKey("barbarian", "rage"),
      )
    : undefined;
  if (!barbarian && critOn === 20) return null;

  const setRaging = (on: boolean) => {
    if (on && rage) {
      // Entrar en furia gasta un uso.
      const used = { ...(character.resourcesUsed ?? {}), [rage.key]: rage.used + 1 };
      void updateCharacter(character.id, { resourcesUsed: used, combat: { ...character.combat, raging: true } });
    } else {
      void updateCharacter(character.id, { combat: { ...character.combat, raging: false } });
      onReckless(false);
    }
  };

  return (
    <div className="martial-bar">
      {barbarian && (
        <>
          <div className={raging ? "rage-status raging" : "rage-status"}>
            {raging ? (
              <>
                <strong>🔥 En furia</strong>
                <span className="hint">
                  +{rageDamage(barbarian.level)} al daño con Fuerza · ventaja en pruebas y salvaciones de Fuerza ·
                  resistencia a daño contundente, cortante y perforante
                </span>
                <button type="button" className="button small" onClick={() => setRaging(false)}>
                  Terminar furia
                </button>
              </>
            ) : (
              <>
                <span className="muted">Sin furia</span>
                <button
                  type="button"
                  className="button small button-primary"
                  disabled={!rage || rage.remaining === 0}
                  onClick={() => setRaging(true)}
                >
                  {rage && rage.remaining === 0 ? "Sin usos de furia" : `Entrar en furia (${rage?.remaining ?? 0})`}
                </button>
              </>
            )}
          </div>
          {canRecklessAttack(character) && (
            <label className="checkbox">
              <input type="checkbox" checked={reckless} onChange={(e) => onReckless(e.target.checked)} />
              Ataque temerario este turno (ventaja con Fuerza; los ataques contra ti también la tienen)
            </label>
          )}
        </>
      )}
      {critOn < 20 && <p className="hint">Crítico mejorado: tus ataques son crítico con {critOn}–20.</p>}
    </div>
  );
}
