import { abilitySchema, damageTypeSchema, type Ability, type DamageType, type ItemUse } from "../../models/character";
import { abilityLabels, damageTypeLabels } from "../labels";

// Botones de uso de un objeto escrito a mano (varita, bastón, poción): qué tira y cuántas cargas gasta.
// Sin cargas, cada uso gasta una unidad del objeto (como una poción).

const DICE = /^\d+d\d+([+-]\d+)?$/i;

interface ItemUsesEditorProps {
  uses: ItemUse[];
  hasCharges: boolean;
  rechargeDice: string | null;
  onSave: (changes: { uses?: ItemUse[]; rechargeDice?: string | null }) => unknown;
}

const newUse = (hasCharges: boolean): ItemUse => ({
  label: hasCharges ? "Usar" : "Beber",
  cost: hasCharges ? 1 : 0,
  dice: "2d4+2",
  perCharge: null,
  kind: hasCharges ? "damage" : "healing",
  damageType: null,
  save: null,
});

export default function ItemUsesEditor({ uses, hasCharges, rechargeDice, onSave }: ItemUsesEditorProps) {
  const change = (index: number, use: ItemUse) => onSave({ uses: uses.map((item, i) => (i === index ? use : item)) });
  const remove = (index: number) => onSave({ uses: uses.filter((_, i) => i !== index) });

  return (
    <div className="item-effects">
      <h3>Botones de uso</h3>
      <p className="hint">
        {hasCharges
          ? "Cada botón gasta sus cargas y tira los dados en el mismo toque."
          : "Sin cargas, cada uso gasta una unidad del objeto (como una poción)."}
      </p>
      {hasCharges && (
        <label className="field">
          <span>Recupera al amanecer (dados, vacío si no se recarga)</span>
          <input
            defaultValue={rechargeDice ?? ""}
            key={rechargeDice ?? ""}
            placeholder="Ej. 1d6+1"
            onBlur={(event) => {
              const value = event.target.value.replace(/\s+/g, "");
              if (value === "") onSave({ rechargeDice: null });
              else if (DICE.test(value)) onSave({ rechargeDice: value });
            }}
          />
        </label>
      )}
      {uses.length > 0 && (
        <ul className="item-effect-list">
          {uses.map((use, index) => (
            <li key={index} className="item-effect">
              <UseRow use={use} hasCharges={hasCharges} onChange={(next) => change(index, next)} />
              <button
                type="button"
                className="button small button-danger"
                aria-label={`Quitar el botón ${use.label}`}
                onClick={() => remove(index)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {uses.length < 6 && (
        <button type="button" className="button small" onClick={() => onSave({ uses: [...uses, newUse(hasCharges)] })}>
          + Agregar botón de uso
        </button>
      )}
    </div>
  );
}

function TextInput({
  label,
  value,
  placeholder,
  onSave,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onSave: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        defaultValue={value}
        key={value}
        placeholder={placeholder}
        onBlur={(event) => {
          const next = event.target.value.trim();
          if (next !== value) onSave(next);
        }}
      />
    </label>
  );
}

function UseRow({
  use,
  hasCharges,
  onChange,
}: {
  use: ItemUse;
  hasCharges: boolean;
  onChange: (use: ItemUse) => void;
}) {
  const dice = (value: string) => value.replace(/\s+/g, "");
  return (
    <div className="item-effect-fields">
      <TextInput
        label="Nombre del botón"
        value={use.label}
        onSave={(label) => label && onChange({ ...use, label: label.slice(0, 60) })}
      />
      <TextInput
        label="Dados"
        value={use.dice}
        placeholder="8d6 o 2d4+2"
        onSave={(value) => DICE.test(dice(value)) && onChange({ ...use, dice: dice(value) })}
      />
      <label className="field">
        <span>Tipo</span>
        <select
          value={use.kind}
          onChange={(e) => onChange({ ...use, kind: e.target.value as ItemUse["kind"], damageType: null })}
        >
          <option value="damage">Daño</option>
          <option value="healing">Curación</option>
        </select>
      </label>
      {use.kind === "damage" && (
        <label className="field">
          <span>Tipo de daño</span>
          <select
            value={use.damageType ?? ""}
            onChange={(e) => onChange({ ...use, damageType: (e.target.value || null) as DamageType | null })}
          >
            <option value="">Sin indicar</option>
            {damageTypeSchema.options.map((type) => (
              <option key={type} value={type}>
                {damageTypeLabels[type]}
              </option>
            ))}
          </select>
        </label>
      )}
      {hasCharges && (
        <>
          <label className="field">
            <span>Cargas que gasta</span>
            <input
              type="number"
              min={0}
              max={20}
              defaultValue={use.cost}
              key={use.cost}
              onBlur={(event) => {
                const cost = Math.trunc(Number(event.target.value));
                if (Number.isInteger(cost) && cost >= 0 && cost <= 20 && cost !== use.cost) onChange({ ...use, cost });
              }}
            />
          </label>
          <TextInput
            label="Dados por carga de más"
            value={use.perCharge ?? ""}
            placeholder="Ej. 1d6 (vacío si no)"
            onSave={(value) =>
              value === ""
                ? onChange({ ...use, perCharge: null })
                : DICE.test(dice(value)) && onChange({ ...use, perCharge: dice(value) })
            }
          />
        </>
      )}
      {use.kind === "damage" && (
        <label className="field">
          <span>Salvación</span>
          <select
            value={use.save?.ability ?? ""}
            onChange={(e) =>
              onChange({
                ...use,
                save: e.target.value
                  ? { ability: e.target.value as Ability, dc: use.save?.dc ?? 13, half: use.save?.half ?? true }
                  : null,
              })
            }
          >
            <option value="">Sin salvación</option>
            {abilitySchema.options.map((ability) => (
              <option key={ability} value={ability}>
                {abilityLabels[ability].long}
              </option>
            ))}
          </select>
        </label>
      )}
      {use.save && (
        <>
          <label className="field">
            <span>CD</span>
            <input
              type="number"
              min={1}
              max={30}
              defaultValue={use.save.dc}
              key={use.save.dc}
              onBlur={(event) => {
                const dc = Math.trunc(Number(event.target.value));
                if (use.save && Number.isInteger(dc) && dc >= 1 && dc <= 30)
                  onChange({ ...use, save: { ...use.save, dc } });
              }}
            />
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={use.save.half}
              onChange={(e) => use.save && onChange({ ...use, save: { ...use.save, half: e.target.checked } })}
            />
            Mitad si la supera
          </label>
        </>
      )}
    </div>
  );
}
