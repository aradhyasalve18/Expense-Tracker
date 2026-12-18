import { useState } from "react";
import Modal from "./Modal";
import { useExpenses } from "../context/ExpensesContext";
import { useToast } from "./Toast";

export default function BudgetModal({ onClose }) {
  const { budget, setBudget } = useExpenses();
  const { notify } = useToast();
  const [value, setValue] = useState(budget > 0 ? String(budget) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(amount) {
    setSaving(true);
    setError("");
    try {
      await setBudget(amount);
      notify(amount > 0 ? "Monthly budget saved." : "Budget removed.");
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    if (saving) return;
    const amount = Number(value);
    if (!value || !Number.isFinite(amount) || amount <= 0) return setError("Enter a budget greater than zero.");
    save(amount);
  }

  return (
    <Modal title="Monthly budget" size="sm" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <div className="dialog-body">
          <p className="dialog-text">Set how much you plan to spend each month. The overview shows how much is safe to spend each day.</p>
          <div className="field">
            <label htmlFor="budget-amount">Budget per month</label>
            <div className="input-wrap">
              <span className="input-prefix" aria-hidden="true">
                ₹
              </span>
              <input
                id="budget-amount"
                className="input input-with-prefix num"
                type="text"
                inputMode="decimal"
                value={value}
                placeholder="20000"
                autoComplete="off"
                autoFocus
                onChange={(e) => /^\d{0,9}(\.\d{0,2})?$/.test(e.target.value) && setValue(e.target.value)}
              />
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="dialog-footer">
          {budget > 0 && (
            <button type="button" className="btn btn-text-danger" onClick={() => save(0)} disabled={saving}>
              Remove
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving" : "Save budget"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
