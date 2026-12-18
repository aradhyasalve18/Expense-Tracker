import { useEffect } from "react";

export default function PageHeader({ title, subtitle, action }) {
  useEffect(() => {
    document.title = `${title} | Expense Tracker`;
  }, [title]);

  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
