import { Wallet } from "lucide-react";

export default function EmptyState({ title, description, action }) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        <Wallet size={22} />
      </span>
      <h2 className="empty-title">{title}</h2>
      {description && <p className="empty-text">{description}</p>}
      {action}
    </div>
  );
}
