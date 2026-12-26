import { useState } from "react";
import { Link } from "react-router";
import { findSubclass, subclassOptions, type SubclassOption } from "../../content/subclassOptions";
import type { Edition } from "../../models/character";
import type { CustomSubclass } from "../../models/subclass";
import RulesText from "./RulesText";

interface SubclassPickerProps {
  classId: string;
  className: string;
  edition: Edition;
  value: string; // lo que tiene ahora (o lo elegido en el asistente)
  customSubclasses: CustomSubclass[];
  onChoose: (name: string) => void;
}

const OTHER = "__otra";

// Menú de subclases: al tocar una se ve su descripción y sus rasgos por nivel, y se elige con un botón.
// Al final, "Otra (escribir a mano)" para una subclase que no está en la app (solo el nombre, sin rasgos).
export default function SubclassPicker({
  classId,
  className,
  edition,
  value,
  customSubclasses,
  onChoose,
}: SubclassPickerProps) {
  const options = subclassOptions(classId, edition, customSubclasses);
  const current = findSubclass(classId, edition, value, customSubclasses);
  const writtenByHand = value.trim() !== "" && !current;
  const [open, setOpen] = useState<string | null>(writtenByHand ? OTHER : null);
  const [typed, setTyped] = useState(writtenByHand ? value : "");

  const toggle = (key: string) => setOpen((now) => (now === key ? null : key));
  const fromPacks = options.some((option) => option.source !== "SRD");

  return (
    <div className="subclass-picker">
      <ul className="subclass-options">
        {options.map((option) => {
          const chosen = current?.key === option.key;
          const expanded = open === option.key;
          return (
            <li key={option.key} className={chosen ? "subclass-option chosen" : "subclass-option"}>
              <button
                type="button"
                className="subclass-option-head"
                aria-expanded={expanded}
                onClick={() => toggle(option.key)}
              >
                <span className="subclass-option-name">{option.name}</span>
                <span className="item-tag">{option.source}</span>
                {chosen && <span className="subclass-chosen-mark">Tu subclase</span>}
              </button>
              {expanded && <SubclassDetail option={option} chosen={chosen} onChoose={() => onChoose(option.name)} />}
            </li>
          );
        })}
        <li className={writtenByHand ? "subclass-option chosen" : "subclass-option"}>
          <button
            type="button"
            className="subclass-option-head"
            aria-expanded={open === OTHER}
            onClick={() => toggle(OTHER)}
          >
            <span className="subclass-option-name">Otra (escribir a mano)</span>
            {writtenByHand && <span className="subclass-chosen-mark">Tu subclase: {value}</span>}
          </button>
          {open === OTHER && (
            <div className="subclass-detail">
              <label className="field">
                <span>Nombre de la subclase</span>
                <input value={typed} onChange={(event) => setTyped(event.target.value)} />
              </label>
              <p className="hint">
                Queda solo el nombre: sus rasgos no salen en la hoja. Para tenerlos completos, agrégala con un paquete
                de contenido.
              </p>
              <button
                type="button"
                className="button button-primary"
                disabled={typed.trim() === "" || typed.trim() === value.trim()}
                onClick={() => onChoose(typed.trim())}
              >
                Usar este nombre
              </button>
            </div>
          )}
        </li>
      </ul>
      <p className="hint">
        {!fromPacks && `La app trae la subclase de ${className} del SRD. `}
        ¿Otra con sus rasgos completos? <Link to="/subclases">Créala en Mis subclases</Link> o cárgala con un paquete en
        Ajustes → Paquetes de contenido.
      </p>
    </div>
  );
}

function SubclassDetail({
  option,
  chosen,
  onChoose,
}: {
  option: SubclassOption;
  chosen: boolean;
  onChoose: () => void;
}) {
  return (
    <div className="subclass-detail">
      {option.intro && <RulesText text={option.intro} />}
      {option.features.length > 0 ? (
        <ul className="subclass-levels">
          {option.features.map((feature, index) => (
            <li key={`${feature.level}-${index}`}>
              <details className="subclass-feature">
                <summary>
                  <span className="item-tag">Nivel {feature.level}</span> <strong>{feature.name}</strong>
                </summary>
                {feature.description ? <RulesText text={feature.description} /> : <p className="muted">Sin texto.</p>}
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Este paquete no trae rasgos para esta subclase.</p>
      )}
      <button type="button" className="button button-primary" disabled={chosen} onClick={onChoose}>
        {chosen ? "Ya es tu subclase" : "Elegir esta subclase"}
      </button>
    </div>
  );
}
