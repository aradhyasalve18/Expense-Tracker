import { useEffect } from "react";
import Brand from "./Brand";
import CategoryIcon from "./CategoryIcon";

const SAMPLE = [
  { name: "Groceries", category: "Food", amount: "₹1,240" },
  { name: "Metro recharge", category: "Transport", amount: "₹500" },
  { name: "Electricity bill", category: "Utilities", amount: "₹1,890" },
];

function Preview() {
  return (
    <div className="preview" aria-hidden="true">
      <p className="preview-label">Safe to spend today</p>
      <p className="preview-amount">₹1,150</p>
      <div className="meter">
        <div className="meter-track">
          <span className="meter-fill meter-ok" style={{ width: "58%" }} />
          <span className="meter-tick" style={{ left: "52%" }} />
        </div>
      </div>
      <p className="preview-meta">₹11,600 of ₹20,000 used</p>
      <ul className="preview-list">
        {SAMPLE.map((r) => (
          <li key={r.name}>
            <CategoryIcon name={r.category} size={16} />
            <span>{r.name}</span>
            <span className="num">{r.amount}</span>
          </li>
        ))}
      </ul>
      <p className="preview-note">Sample data</p>
    </div>
  );
}

export default function AuthShell({ title, subtitle, children, footer }) {
  useEffect(() => {
    document.title = `${title} | Expense Tracker`;
  }, [title]);

  return (
    <div className="auth-split">
      <aside className="auth-aside">
        <Brand light />
        <div className="auth-pitch">
          <h2>Know where every rupee goes.</h2>
          <p>Log an expense in seconds, set a monthly budget and see how much is safe to spend each day.</p>
        </div>
        <Preview />
      </aside>
      <main className="auth-main">
        <div className="auth-panel">
          <div className="auth-brand-mobile">
            <Brand />
          </div>
          <h1 className="auth-title">{title}</h1>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
          {children}
          {footer && <p className="auth-footer">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
