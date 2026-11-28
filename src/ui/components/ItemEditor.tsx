import {
  armorTypeSchema,
  itemCategorySchema,
  type ArmorType,
  type InventoryItem,
  type ItemCategory,
} from "../../models/character";
import { armorTypeLabels, itemCategoryLabels } from "../labels";
import EditableField from "./EditableField";

interface ItemEditorProps {
  item: InventoryItem;
  onSave: (changes: Partial<Omit<InventoryItem, "id">>) => Promise<unknown>;
}

export default function ItemEditor({ item, onSave }: ItemEditorProps) {
  const armor = item.armor;
  const charges = item.charges;

  // Al cambiar de categoría se ajustan los datos que dependen de ella:
  // "Armadura" crea datos de armadura, "Escudo" pone +2 si no tenía bonificador,
  // y el objeto se desequipa para no dejar dos armaduras o dos escudos puestos.
  function changeCategory(category: ItemCategory) {
    void onSave({
      category,
      armor: category === "armor" ? (armor ?? { type: "light", baseAc: 11, stealthDisadvantage: false }) : null,
      acBonus: category === "shield" && item.acBonus === 0 ? 2 : item.acBonus,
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