import type { ReactNode } from "react";

interface EmptyStateProps {
  image: string; // archivo en public/arte/
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}

// Pantalla vacía con ilustración: invita a dar el primer paso.
export default function EmptyState({ image, title, action, children }: EmptyStateProps) {
  return (
    <div className="panel empty-state">
      <img src={`${import.meta.env.BASE_URL}arte/${image}`} alt="" width="240" height="240" loading="lazy" />
      <h2>{title}</h2>
      {children}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
