import { useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import DataGate from "../components/DataGate";
import EmptyState from "../components/EmptyState";
import CategoryIcon from "../components/CategoryIcon";
import DayStrip from "../components/DayStrip";
import BudgetModal from "../components/BudgetModal";
import Modal from "../components/Modal";
import { useToast } from "../components/Toast";
import { useExpenses } from "../context/ExpensesContext";
import { CATEGORIES, currentMonthKey, dayLabel, fmtDate, fmtINR, fmtMonth, groupByDate, monthKey, sumAmounts } from "../lib/utils";

const SORTS = {
  newest: { label: "Newest first", fn: null },
  oldest: { label: "Oldest first", fn: (a, b) => a.date.localeCompare(b.date) },
  highest: { label: "Highest amount", fn: (a, b) => b.amount - a.amount },
  lowest: { label: "Lowest amount", fn: (a, b) => a.amount - b.amount },
};

function Row({ expense, showDate, onEdit, onDelete }) {
  return (
    <li className="row">
      <button type="button" className="row-main" onClick={() => onEdit(expense)} aria-label={`Edit ${expense.name}`}>
        <CategoryIcon name={expense.category} />
        <span className="row-text">
          <span className="row-name">{expense.name}</span>
          <span className="row-meta">{showDate ? `${expense.category}, ${fmtDate(expense.date)}` : expense.category}</span>
        </span>
        <span className="row-amount num">{fmtINR(expense.amount)}</span>
      </button>
      <button type="button" className="icon-btn icon-btn-danger row-delete" onClick={() => onDelete(expense)} aria-label={`Delete ${expense.name}`}>
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </li>
  );
}

export default function Expenses() {
  const { expenses, budget, openEditor, removeExpense } = useExpenses();
  const { notify } = useToast();
  const [month, setMonth] = useState(currentMonthKey());
  const [day, setDay] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);

  const searching = search.trim() !== "";

  const inMonth = useMemo(() => expenses.filter((e) => monthKey(e.date) === month), [expenses, month]);
  const monthTotal = useMemo(() => sumAmounts(inMonth), [inMonth]);
  const activeDates = useMemo(() => new Set(inMonth.map((e) => e.date)), [inMonth]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    // Searching looks through every month so nothing is hidden by the calendar.
    const base = term ? expenses.filter((e) => e.name.toLowerCase().includes(term)) : inMonth.filter((e) => !day || e.date === day);
    const list = base.filter((e) => category === "All" || e.category === category);
    const compare = SORTS[sort].fn;
    return compare ? [...list].sort(compare) : list;
  }, [expenses, inMonth, search, day, category, sort]);

  const byDay = sort === "newest" || sort === "oldest";
  const groups = useMemo(() => (byDay ? groupByDate(filtered) : []), [byDay, filtered]);
  const filtersActive = searching || category !== "All" || day !== null;

  function changeMonth(next) {
    setMonth(next);
    setDay(null);
  }

  function clearFilters() {
    setSearch("");
    setCategory("All");
    setDay(null);
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await removeExpense(pendingDelete.id);
      notify("Expense deleted.");
      setPendingDelete(null);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader title="Expenses" subtitle="Pick a day, or search across every month." />
      <DataGate>
        {expenses.length === 0 ? (
          <div className="card">
            <EmptyState
              title="No expenses yet"
              description="Expenses you add will be listed here."
              action={
                <button type="button" className="btn btn-accent" onClick={() => openEditor()}>
                  Add expense
                </button>
              }
            />
          </div>
        ) : (
          <div className="stack">
            <DayStrip month={month} onMonthChange={changeMonth} selected={day} onSelect={setDay} activeDates={activeDates} />

            <div className="tiles">
              <button type="button" className="tile tile-purple" onClick={() => setBudgetOpen(true)}>
                <span className="tile-label">Monthly budget</span>
                <span className="tile-value num">{budget > 0 ? fmtINR(budget) : "Not set"}</span>
                <span className="tile-sub">{budget > 0 ? "Tap to edit" : "Tap to set a budget"}</span>
              </button>
              <div className="tile tile-orange">
                <span className="tile-label">Total expense</span>
                <span className="tile-value num">{fmtINR(monthTotal)}</span>
                <span className="tile-sub">{fmtMonth(month, true)}</span>
              </div>
            </div>

            <div className="toolbar">
              <div className="input-wrap toolbar-search">
                <Search size={18} className="input-icon" aria-hidden="true" />
                <input
                  className="input input-with-icon"
                  type="search"
                  placeholder="Search all expenses"
                  aria-label="Search expenses"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select className="input" aria-label="Sort expenses" value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pills" role="group" aria-label="Filter by category">
              {["All", ...CATEGORIES].map((c) => (
                <button key={c} type="button" className={`pill ${category === c ? "pill-on" : ""}`} aria-pressed={category === c} onClick={() => setCategory(c)}>
                  {c}
                </button>
              ))}
            </div>

            <p className="result-summary" aria-live="polite">
              <strong className="num">{fmtINR(sumAmounts(filtered))}</strong> across {filtered.length} {filtered.length === 1 ? "expense" : "expenses"}
              {searching ? " in all months" : day ? ` on ${dayLabel(day)}` : ""}
              {filtersActive && (
                <button type="button" className="link-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </p>

            {filtered.length === 0 ? (
              <div className="card">
                <EmptyState
                  title={searching || category !== "All" || day ? "No matching expenses" : `Nothing in ${fmtMonth(month, true)}`}
                  description={searching || category !== "All" || day ? "Try a different search, day or category." : "Use the arrows above to look at another month, or add an expense."}
                />
              </div>
            ) : byDay ? (
              groups.map((g) => (
                <section key={g.date} className="day">
                  <header className="day-head">
                    <h2>{g.label}</h2>
                    <span className="num">{fmtINR(g.total)}</span>
                  </header>
                  <ul className="card card-flush rows">
                    {g.items.map((e) => (
                      <Row key={e.id} expense={e} onEdit={openEditor} onDelete={setPendingDelete} />
                    ))}
                  </ul>
                </section>
              ))
            ) : (
              <ul className="card card-flush rows">
                {filtered.map((e) => (
                  <Row key={e.id} expense={e} showDate onEdit={openEditor} onDelete={setPendingDelete} />
                ))}
              </ul>
            )}
          </div>
        )}
      </DataGate>

      {budgetOpen && <BudgetModal onClose={() => setBudgetOpen(false)} />}

      {pendingDelete && (
        <Modal title="Delete expense" size="sm" onClose={() => !deleting && setPendingDelete(null)}>
          <div className="dialog-body">
            <p className="dialog-text">
              Delete <strong>{pendingDelete.name}</strong> ({fmtINR(pendingDelete.amount)}, {dayLabel(pendingDelete.date)})? This cannot be undone.
            </p>
          </div>
          <div className="dialog-footer">
            <span className="spacer" />
            <button type="button" className="btn" onClick={() => setPendingDelete(null)} disabled={deleting}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
              {deleting ? "Deleting" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
