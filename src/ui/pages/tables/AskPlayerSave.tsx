import { useEffect, useRef, useState } from "react";
import { askPlayerSaves } from "../../../cloud/playerSavesApi";
import type { Ability } from "../../../models/character";
import { roll } from "../../dice/diceStore";
import { CONDITIONS } from "../../../rules/core/conditions";
import { abilityLabels, conditionLabels } from "../../labels";

export interface SaveAskTarget {
  id: string; // usuario
  name: string;
  characterId: string | null;
}

export interface SaveAskPreset {
  source: string; // "Dragón rojo adulto"
  label: string; // "Aliento de fuego"
  ability: Ability;
  dc: number;
  halfOnSave: boolean;
  formula: string | null; // daño a tirar ("18d6")
  damageType: string | null;
  condition: string | null; // estado que deja si falla ("asustado")
}

interface AskPlayerSaveProps {
  table: { id: string; name: string };
  targets: SaveAskTarget[];
  secret: boolean;
  preset?: SaveAskPreset;
  onSent?: () => void;
}

const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

// El DM pide una salvación a uno o varios jugadores; a cada uno le llega "¡Tira salvación!" en su teléfono.
export default function AskPlayerSave({ table, targets, secret, preset, onSent }: AskPlayerSaveProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [ability, setAbility] = useState<Ability>(preset?.ability ?? "dex");
  const [dc, setDc] = useState(String(preset?.dc ?? 13));
  const [amount, setAmount] = useState("");
  const [half, setHalf] = useState(preset?.halfOnSave ?? true);
  const [label, setLabel] = useState(preset?.label ?? "");
  const [condition, setCondition] = useState(preset?.condition ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const box = useRef<HTMLDivElement>(null);

  // Al abrirlo desde una acción del monstruo, se acerca a la vista.
  useEffect(() => {
    if (preset) box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [preset]);

  if (targets.length === 0) {
    return <p className="hint">Cuando tus jugadores estén en la mesa, aquí podrás pedirles salvaciones.</p>;
  }
  const dcValue = Number.parseInt(dc, 10);
  const amountValue = Number.parseInt(amount, 10);
  const chosen = targets.filter((target) => selected.includes(target.id));

  // Tira el daño de la acción (una sola tirada para todos los objetivos) y lo deja escrito.
  async function rollDamage(): Promise<number | null> {
    if (!preset?.formula) return null;
    const shown = await roll({
      formula: preset.formula,
      label: `${preset.label} (daño)`,
      characterName: preset.source,
      table,
      secret,
      online: true,
    });
    if (!shown) return null;
    setAmount(String(shown.result.total));
    return shown.result.total;
  }

  async function handleSend() {
    setBusy(true);
    setMessage("");
    try {
      // Si la acción hace daño y aún no se tiró, se tira ahora: así la salvación nunca sale sin daño.
      let damage = amountValue > 0 ? amountValue : null;
      if (damage === null && preset?.formula) damage = await rollDamage();
      await askPlayerSaves({
        tableId: table.id,
        source: preset?.source ?? "El DM",
        label: label.trim(),
        ability,
        dc: dcValue,
        amount: damage,
        damageType: preset?.damageType ?? null,
        halfOnSave: half,
        condition: condition || null,
        targets: chosen.map((target) => ({ userId: target.id, characterId: target.characterId })),
      });
      setMessage(
        `Pedida a ${chosen.map((target) => target.name).join(", ")}${damage ? ` (${damage} de daño)` : ""}. Abajo ves sus resultados.`,
      );
      setSelected([]);
      setAmount(""); // la siguiente vez se tira daño nuevo
      onSent?.();
    } catch (sendError) {
      setMessage(sendError instanceof Error ? sendError.message : "No se pudo pedir la salvación.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ask-save" ref={box}>
      <div className="spell-target-options">
        {targets.map((target) => (
          <label key={target.id} className="checkbox">
            <input
              type="checkbox"
              checked={selected.includes(target.id)}
              onChange={() =>
                setSelected(
                  selected.includes(target.id) ? selected.filter((id) => id !== target.id) : [...selected, target.id],
                )
              }
            />
            {target.name}
          </label>
        ))}
      </div>
      <div className="ask-save-fields">
        <label className="field">
          <span>Salvación de</span>
          <select value={ability} onChange={(event) => setAbility(event.target.value as Ability)}>
            {ABILITIES.map((key) => (
              <option key={key} value={key}>
                {abilityLabels[key].long}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>CD</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={40}
            value={dc}
            onChange={(e) => setDc(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Daño (opcional)</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            value={amount}
            placeholder={preset?.formula ?? "—"}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Si falla, queda</span>
          <select value={condition} onChange={(event) => setCondition(event.target.value)}>
            <option value="">— Sin estado —</option>
            {CONDITIONS.map((id) => (
              <option key={id} value={id}>
                {conditionLabels[id]}
              </option>
            ))}
          </select>
        </label>
        {!preset && (
          <label className="field">
            <span>Qué es (opcional)</span>
            <input
              value={label}
              maxLength={60}
              placeholder="Ej. Trampa de dardos"
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
        )}
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={half} onChange={(event) => setHalf(event.target.checked)} />
        Si la supera, recibe la mitad del daño
      </label>
      <div className="form-actions">
        {preset?.formula && (
          <button type="button" className="button" disabled={busy} onClick={() => void rollDamage()}>
            Tirar daño ({preset.formula})
          </button>
        )}
        <button
          type="button"
          className="button button-primary"
          disabled={busy || chosen.length === 0 || !(dcValue > 0)}
          onClick={() => void handleSend()}
        >
          {preset?.formula && !(amountValue > 0) ? "Tirar daño y pedir salvación" : "Pedir salvación"}
          {chosen.length > 1 ? ` a ${chosen.length}` : ""}
        </button>
      </div>
      {message && <p className="hint spell-target-message">{message}</p>}
    </div>
  );
}
