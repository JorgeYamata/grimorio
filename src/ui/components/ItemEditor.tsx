import {
  armorTypeSchema,
  damageTypeSchema,
  itemCategorySchema,
  weaponMasterySchema,
  type ArmorType,
  type DamageType,
  type InventoryItem,
  type ItemCategory,
  type Weapon,
  type WeaponMastery,
} from "../../models/character";
import { defaultWeapon } from "../../models/inventory";
import { masteryNames } from "../../rules/core/weaponMastery";
import { parseFormula } from "../../rules/dice";
import { armorTypeLabels, damageTypeLabels, itemCategoryLabels } from "../labels";
import EditableField from "./EditableField";
import ItemEffectsEditor from "./ItemEffectsEditor";
import ItemUsesEditor from "./ItemUsesEditor";

interface ItemEditorProps {
  item: InventoryItem;
  onSave: (changes: Partial<Omit<InventoryItem, "id">>) => Promise<unknown>;
}

export default function ItemEditor({ item, onSave }: ItemEditorProps) {
  const armor = item.armor;
  const charges = item.charges;
  const weapon = item.weapon;
  const saveWeapon = (changes: Partial<Weapon>) =>
    weapon ? onSave({ weapon: { ...weapon, ...changes } }) : Promise.resolve();

  // Al cambiar de categoría se ajustan los datos que dependen de ella:
  // "Armadura" crea datos de armadura, "Escudo" pone +2 si no tenía bonificador,
  // y el objeto se desequipa para no dejar dos armaduras o dos escudos puestos.
  function changeCategory(category: ItemCategory) {
    void onSave({
      category,
      armor: category === "armor" ? (armor ?? { type: "light", baseAc: 11, stealthDisadvantage: false }) : null,
      acBonus: category === "shield" && item.acBonus === 0 ? 2 : item.acBonus,
      weapon: category === "weapon" ? (weapon ?? defaultWeapon()) : null,
      equipped: false,
    });
  }

  return (
    <div className="item-editor">
      <div className="edit-grid">
        <EditableField label="Nombre" value={item.name} onSave={(v) => onSave({ name: v })} />
        <label className="field">
          <span>Categoría</span>
          <select value={item.category} onChange={(event) => changeCategory(event.target.value as ItemCategory)}>
            {itemCategorySchema.options.map((category) => (
              <option key={category} value={category}>
                {itemCategoryLabels[category]}
              </option>
            ))}
          </select>
        </label>
        <EditableField
          label="Cantidad"
          kind="number"
          min={0}
          value={item.quantity}
          onSave={(v) => onSave({ quantity: Number(v) })}
        />
        <EditableField
          label="Peso por unidad (lb)"
          kind="number"
          min={0}
          step={0.1}
          value={item.weight}
          onSave={(v) => onSave({ weight: Number(v) })}
        />
        <EditableField
          label="Valor por unidad (po)"
          kind="number"
          min={0}
          step={0.01}
          value={item.value}
          onSave={(v) => onSave({ value: Number(v) })}
        />
        <EditableField
          label="Bonificador a la CA"
          kind="number"
          value={item.acBonus}
          onSave={(v) => onSave({ acBonus: Number(v) })}
        />
      </div>

      {armor && (
        <div className="edit-grid">
          <label className="field">
            <span>Tipo de armadura</span>
            <select
              value={armor.type}
              onChange={(event) => void onSave({ armor: { ...armor, type: event.target.value as ArmorType } })}
            >
              {armorTypeSchema.options.map((type) => (
                <option key={type} value={type}>
                  {armorTypeLabels[type]}
                </option>
              ))}
            </select>
          </label>
          <EditableField
            label="CA base"
            kind="number"
            min={0}
            value={armor.baseAc}
            onSave={(v) => onSave({ armor: { ...armor, baseAc: Number(v) } })}
          />
          <label className="checkbox">
            <input
              type="checkbox"
              checked={armor.stealthDisadvantage}
              onChange={(event) => void onSave({ armor: { ...armor, stealthDisadvantage: event.target.checked } })}
            />
            Desventaja en Sigilo
          </label>
        </div>
      )}

      {weapon && <WeaponFields weapon={weapon} onSave={saveWeapon} />}
      {!weapon && item.category === "weapon" && (
        <p className="hint">
          Esta arma no tiene datos de ataque (se creó antes de que existieran).{" "}
          <button type="button" className="button small" onClick={() => void onSave({ weapon: defaultWeapon() })}>
            Agregar datos de ataque
          </button>
        </p>
      )}

      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={item.attuned}
            onChange={(event) => void onSave({ attuned: event.target.checked })}
          />
          Sintonizado
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={item.requiresAttunement}
            onChange={(event) => void onSave({ requiresAttunement: event.target.checked })}
          />
          Necesita sintonización para funcionar
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={charges !== null}
            onChange={(event) => void onSave({ charges: event.target.checked ? { current: 1, max: 1 } : null })}
          />
          Tiene usos o cargas
        </label>
      </div>

      {charges && (
        <div className="edit-grid">
          <EditableField
            label="Usos restantes"
            kind="number"
            min={0}
            value={charges.current}
            onSave={(v) => onSave({ charges: { ...charges, current: Number(v) } })}
          />
          <EditableField
            label="Usos máximos"
            kind="number"
            min={1}
            value={charges.max}
            onSave={(v) => onSave({ charges: { ...charges, max: Number(v) } })}
          />
        </div>
      )}

      {(charges || item.uses.length > 0 || item.category === "consumable" || item.category === "magic") && (
        <ItemUsesEditor
          uses={item.uses}
          hasCharges={charges !== null}
          rechargeDice={item.rechargeDice}
          onSave={(changes) => onSave(changes)}
        />
      )}

      {(item.category === "magic" || item.effects.length > 0 || item.requiresAttunement) && (
        <ItemEffectsEditor effects={item.effects} onSave={(effects) => onSave({ effects })} />
      )}
      {item.category !== "magic" && item.effects.length === 0 && !item.requiresAttunement && (
        <p className="hint">
          ¿Es un objeto mágico con efectos (CA, salvaciones, características)?{" "}
          <button type="button" className="button small" onClick={() => void onSave({ category: "magic" })}>
            Marcarlo como mágico
          </button>
        </p>
      )}

      <EditableField
        label="Propiedades"
        value={item.properties}
        placeholder="Ej. Sutil, ligera, 1d6 perforante"
        onSave={(v) => onSave({ properties: v })}
      />
      <EditableField
        label="Descripción"
        kind="textarea"
        value={item.description}
        onSave={(v) => onSave({ description: v })}
      />
    </div>
  );
}
// Datos de ataque y daño de un arma.
function WeaponFields({ weapon, onSave }: { weapon: Weapon; onSave: (changes: Partial<Weapon>) => Promise<unknown> }) {
  // Valida los dados antes de guardar: si no se entienden, se avisa y no se guarda.
  const saveDice = async (field: "damage" | "versatile" | "extraDice", text: string) => {
    const clean = text.trim();
    if (field !== "damage" && clean === "") return onSave({ [field]: null });
    parseFormula(clean); // lanza un error con mensaje claro
    return onSave({ [field]: clean });
  };

  return (
    <div className="weapon-fields">
      <h3>Datos del arma</h3>
      <div className="edit-grid">
        <label className="field">
          <span>Tipo</span>
          <select value={weapon.kind} onChange={(e) => void onSave({ kind: e.target.value as Weapon["kind"] })}>
            <option value="melee">Cuerpo a cuerpo</option>
            <option value="ranged">A distancia</option>
          </select>
        </label>
        <label className="field">
          <span>Categoría</span>
          <select
            value={weapon.martial ? "martial" : "simple"}
            onChange={(e) => void onSave({ martial: e.target.value === "martial" })}
          >
            <option value="simple">Sencilla</option>
            <option value="martial">Marcial</option>
          </select>
        </label>
        <EditableField
          label="Daño (dados)"
          value={weapon.damage}
          placeholder="1d8"
          onSave={(v) => saveDice("damage", v)}
        />
        <label className="field">
          <span>Tipo de daño</span>
          <select value={weapon.damageType} onChange={(e) => void onSave({ damageType: e.target.value as DamageType })}>
            {damageTypeSchema.options.map((type) => (
              <option key={type} value={type}>
                {damageTypeLabels[type]}
              </option>
            ))}
          </select>
        </label>
        <EditableField
          label="A dos manos (versátil)"
          value={weapon.versatile ?? ""}
          placeholder="Ej. 1d10 (vacío si no es versátil)"
          onSave={(v) => saveDice("versatile", v)}
        />
        <EditableField
          label="Alcance"
          value={weapon.range}
          placeholder="Ej. 80/320"
          onSave={(v) => onSave({ range: v })}
        />
        <EditableField
          label="Bonificador mágico al ataque"
          kind="number"
          value={weapon.attackBonus}
          onSave={(v) => onSave({ attackBonus: Number(v) })}
        />
        <EditableField
          label="Bonificador al daño"
          kind="number"
          value={weapon.damageBonus}
          onSave={(v) => onSave({ damageBonus: Number(v) })}
        />
        <EditableField
          label="Dados extra al impactar"
          value={weapon.extraDice ?? ""}
          placeholder="Ej. 2d6 (arma mágica; vacío si no tiene)"
          onSave={(v) => saveDice("extraDice", v)}
        />
        <label className="field">
          <span>Tipo de los dados extra</span>
          <select
            value={weapon.extraDamageType ?? ""}
            onChange={(e) => void onSave({ extraDamageType: (e.target.value || null) as DamageType | null })}
          >
            <option value="">El mismo del arma</option>
            {damageTypeSchema.options.map((type) => (
              <option key={type} value={type}>
                {damageTypeLabels[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Maestría (reglas 2024)</span>
          <select
            value={weapon.mastery ?? ""}
            onChange={(e) => void onSave({ mastery: (e.target.value || null) as WeaponMastery | null })}
          >
            <option value="">Sin maestría</option>
            {weaponMasterySchema.options.map((mastery) => (
              <option key={mastery} value={mastery}>
                {masteryNames[mastery]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={weapon.proficient}
            onChange={(e) => void onSave({ proficient: e.target.checked })}
          />
          Soy competente con esta arma
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={weapon.finesse}
            onChange={(e) => void onSave({ finesse: e.target.checked })}
          />
          Sutil (usa FUE o DES)
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={weapon.thrown} onChange={(e) => void onSave({ thrown: e.target.checked })} />
          Arrojadiza
        </label>
      </div>
    </div>
  );
}
