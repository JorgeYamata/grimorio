interface PlaceholderProps {
  title: string;
  stage?: number;
}

export default function Placeholder({ title, stage }: PlaceholderProps) {
  return (
    <section className="panel placeholder">
      <h2>{title}</h2>
      <p>{stage ? `Esta sección se construirá en la Etapa ${stage}.` : "Esta página no existe."}</p>
    </section>
  );
}