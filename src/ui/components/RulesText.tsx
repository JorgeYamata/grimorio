import { convertDistances, useDistanceUnits } from "../units";

interface RulesTextProps {
  text: string;
}

// Texto de reglas del SRD: párrafos separados por línea en blanco y "**Nombre.**" al inicio en negritas.
export default function RulesText({ text }: RulesTextProps) {
  const units = useDistanceUnits();
  return (
    <div className="rules-text">
      {convertDistances(text, units)
        .split(/\n{2,}/)
        .map((paragraph, index) => {
          const match = /^\*\*(.+?)\*\*\s*(.*)$/s.exec(paragraph);
          return match ? (
            <p key={index}>
              <strong>{match[1]}</strong> {match[2]}
            </p>
          ) : (
            <p key={index}>{paragraph}</p>
          );
        })}
    </div>
  );
}
