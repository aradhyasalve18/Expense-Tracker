import { IndianRupee } from "lucide-react";

export default function Brand({ light = false }) {
  return (
    <div className={`brand ${light ? "brand-light" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <IndianRupee size={16} strokeWidth={2.6} />
      </span>
      <span className="brand-name">Expense Tracker</span>
    </div>
  );
}
