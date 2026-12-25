import { useMemo, useRef, useState } from "react";
import Modal from "./Modal";
import CategoryIcon from "./CategoryIcon";
import { useExpenses } from "../context/ExpensesContext";
import { useToast } from "./Toast";
import { predict, train } from "../lib/categorizer";
import { CATEGORIES, CATEGORY_COLORS, todayISO } from "../lib/utils";

function ExpenseForm({ expense, onClose }) {
  const { expenses, addExpense, updateExpense, removeExpense } = useExpenses();
  const { notify } = useToast();
  const editing = Boolean(expense);

  const [form, setForm] = useState({
    name: expense?.name || "",
    amount: expense ? String(expense.amount) : "",
    category: expense?.category || "Food",
    date: expense?.date || todayISO(),
  });
  const [categoryChosen, setCategoryChosen] = useState(editing);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Distinct earlier descriptions, newest first, used for quick entry.
  const known = useMemo(() => {
    const seen = new Map();
    expenses.forEach((e) => {
      const key = e.name.trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, e);
    });
    return seen;
  }, [expenses]);

  const model = useMemo(() => train(expenses), [expenses]);
  const [suggested, setSuggested] = useState(false);

  const autoAmount = useRef("");

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  function onNameChange(value) {
    const match = editing ? null : known.get(value.trim().toLowerCase());
    const guess = editing || categoryChosen || match ? null : predict(model, value);
    setSuggested(Boolean(guess));
    setForm((f) => {
      const next = { ...f, name: value };
      if (!editing && !categoryChosen) next.category = match?.category || guess?.category || "Food";
      // Only fill or clear an amount the app filled itself, never a typed or spoken one.
      if (!editing && (!f.amount || f.amount === autoAmount.current)) {
        autoAmount.current = match ? String(match.amount) : "";
        next.amount = autoAmount.current;
      }
      return next;
    });
  }

  function onAmountChange(value) {
    autoAmount.current = "";
    if (/^\d{0,9}(\.\d{0,2})?$/.test(value)) set("amount")(value);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const name = form.name.trim();
    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) return setError("Enter an amount greater than zero.");
    if (!name) return setError("Enter a description.");
    if (!form.date) return setError("Choose a date.");

    setError("");
    setSaving(true);
    try {
      const payload = { name, amount, category: form.category, date: form.date };
      if (editing) await updateExpense(expense.id, payload);
      else await addExpense(payload);
      notify(editing ? "Expense updated." : "Expense added.");
      onClose();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  async function onDelete() {
    setSaving(true);
    try {
      await removeExpense(expense.id);
      notify("Expense deleted.");
      onClose();
    } catch (err) {
      setError(err.message);
      setConfirmingDelete(false);
      setSaving(false);
    }
  }

  return (
    <Modal title={editing ? "Edit expense" : "Add expense"} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <div className="dialog-body">
          <div className="amount-field">
            <label htmlFor="exp-amount" className="sr-only">
              Amount
            </label>
            <span className="amount-sign" aria-hidden="true">
              ₹
            </span>
            <input
              id="exp-amount"
              className="amount-input"
              type="text"
              inputMode="decimal"
              value={form.amount}
              placeholder="0"
              onChange={(e) => onAmountChange(e.target.value)}
              autoComplete="off"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="exp-name">Description</label>
            <input
              id="exp-name"
              className="input"
              type="text"
              list="exp-names"
              value={form.name}
              maxLength={100}
              placeholder="What was it for?"
              onChange={(e) => onNameChange(e.target.value)}
              autoComplete="off"
            />
            <datalist id="exp-names">
              {Array.from(known.values())
                .slice(0, 30)
                .map((e) => (
                  <option key={e.id} value={e.name} />
                ))}
            </datalist>
          </div>

          <div className="field">
            <span className="field-label" id="exp-category-label">
              Category{suggested && !categoryChosen ? " (suggested)" : ""}
            </span>
            <div className="chips" role="radiogroup" aria-labelledby="exp-category-label">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={form.category === c}
                  className={`chip ${form.category === c ? "chip-on" : ""}`}
                  style={{ "--c": CATEGORY_COLORS[c] }}
                  onClick={() => {
                    set("category")(c);
                    setCategoryChosen(true);
                  }}
                >
                  <CategoryIcon name={c} size={16} />
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="exp-date">Date</label>
            <input id="exp-date" className="input" type="date" value={form.date} onChange={(e) => set("date")(e.target.value)} />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="dialog-footer">
          {confirmingDelete ? (
            <>
              <span className="dialog-footer-text">Delete this expense?</span>
              <button type="button" className="btn" onClick={() => setConfirmingDelete(false)} disabled={saving}>
                Keep
              </button>
              <button type="button" className="btn btn-danger" onClick={onDelete} disabled={saving}>
                {saving ? "Deleting" : "Delete"}
              </button>
            </>
          ) : (
            <>
              {editing && (
                <button type="button" className="btn btn-text-danger" onClick={() => setConfirmingDelete(true)} disabled={saving}>
                  Delete
                </button>
              )}
              <span className="spacer" />
              <button type="button" className="btn" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving" : editing ? "Save changes" : "Add expense"}
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default function ExpenseModal() {
  const { editor, closeEditor } = useExpenses();
  if (!editor.open) return null;
  return <ExpenseForm key={editor.expense?.id || "new"} expense={editor.expense} onClose={closeEditor} />;
}
