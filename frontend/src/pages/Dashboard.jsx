import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil } from "lucide-react";
import PageHeader from "../components/PageHeader";
import DataGate from "../components/DataGate";
import EmptyState from "../components/EmptyState";
import CategoryIcon from "../components/CategoryIcon";
import BudgetModal from "../components/BudgetModal";
import { SpendBars } from "../components/Charts";
import { useExpenses } from "../context/ExpensesContext";
import {
  currentMonthKey,
  daysInMonth,
  fmtINR,
  fmtMonth,
  groupByCategory,
  groupByDay,
  groupByMonth,
  dayLabel,
  lastMonths,
  monthKey,
  shiftMonth,
  sumAmounts,
  todayISO,
} from "../lib/utils";

// Compares this month with the same stretch of last month, not the whole month.
function changeNote(current, previousToDate) {
  if (previousToDate <= 0) return null;
  const pct = Math.round(((current - previousToDate) / previousToDate) * 100);
  if (pct === 0) return "Same as this point last month";
  return `${Math.abs(pct)}% ${pct > 0 ? "higher" : "lower"} than this point last month`;
}

function SpendCard({ stats, budget, onEditBudget }) {
  const { total, day, dim, remaining, perDay, status, usedPct, pacePct } = stats;
  const statusText = { ok: "On track", watch: "Spending faster than planned", over: "Over budget" }[status];

  return (
    <section className="spend-card" aria-label="This month">
      <div className="spend-top">
        <div>
          <p className="spend-label">Spent in {fmtMonth(stats.now, true)}</p>
          <p className="spend-amount">{fmtINR(total)}</p>
        </div>
        <span className="spend-day">
          Day {day} of {dim}
        </span>
      </div>

      {stats.note && <p className="spend-note">{stats.note}</p>}

      {budget > 0 ? (
        <>
          <div className="meter" role="img" aria-label={`${Math.round(usedPct)}% of budget used`}>
            <div className="meter-track">
              <span className={`meter-fill meter-${status}`} style={{ width: `${Math.min(usedPct, 100)}%` }} />
              <span className="meter-tick" style={{ left: `${pacePct}%` }} title="Where an even pace would be today" />
            </div>
          </div>
          <div className="spend-foot">
            <div>
              <p className="spend-foot-label">Budget</p>
              <p className="spend-foot-value">{fmtINR(budget)}</p>
            </div>
            <div>
              <p className="spend-foot-label">{remaining >= 0 ? "Safe to spend today" : "Over budget by"}</p>
              <p className="spend-foot-value">{fmtINR(remaining >= 0 ? perDay : -remaining)}</p>
            </div>
            <div className="spend-foot-end">
              <p className={`status status-${status}`}>{statusText}</p>
              <button type="button" className="spend-link" onClick={onEditBudget}>
                <Pencil size={13} aria-hidden="true" />
                Edit budget
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="spend-foot spend-foot-empty">
          <p className="spend-foot-label">Set a monthly budget to see how much is safe to spend each day.</p>
          <button type="button" className="btn btn-accent" onClick={onEditBudget}>
            Set budget
          </button>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { expenses, budget, openEditor } = useExpenses();
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [view, setView] = useState("weekly");

  const stats = useMemo(() => {
    const now = currentMonthKey();
    const thisMonth = expenses.filter((e) => monthKey(e.date) === now);
    const previous = expenses.filter((e) => monthKey(e.date) === shiftMonth(now, -1));
    const total = sumAmounts(thisMonth);
    const day = Number(todayISO().slice(8, 10));
    const dim = daysInMonth(now);
    const previousToDate = sumAmounts(previous.filter((e) => Number(e.date.slice(8, 10)) <= day));
    const remaining = budget - total;
    const pacePct = (day / dim) * 100;
    const usedPct = budget > 0 ? (total / budget) * 100 : 0;
    let status = "ok";
    if (budget > 0 && total > budget) status = "over";
    else if (budget > 0 && usedPct > pacePct) status = "watch";
    return {
      now,
      total,
      day,
      dim,
      remaining,
      perDay: remaining > 0 ? remaining / (dim - day + 1) : 0,
      usedPct,
      pacePct,
      status,
      note: changeNote(total, previousToDate),
      categories: groupByCategory(thisMonth),
    };
  }, [expenses, budget]);

  const bars = useMemo(() => {
    if (view === "weekly") {
      const week = groupByDay(expenses, 7);
      return {
        data: week.map((d) => ({ key: d.date, label: d.weekday, total: d.total, tooltipLabel: dayLabel(d.date) })),
        highlight: todayISO(),
      };
    }
    const months = groupByMonth(expenses, lastMonths(6));
    return {
      data: months.map((m) => ({ ...m, tooltipLabel: fmtMonth(m.key, true) })),
      highlight: currentMonthKey(),
    };
  }, [expenses, view]);

  return (
    <>
      <PageHeader title="Home" subtitle={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} />
      <DataGate>
        {expenses.length === 0 ? (
          <div className="card">
            <EmptyState
              title="No expenses yet"
              description="Add your first expense to start tracking. You can set a monthly budget any time."
              action={
                <div className="empty-actions">
                  <button type="button" className="btn btn-accent" onClick={() => openEditor()}>
                    Add expense
                  </button>
                  <button type="button" className="btn" onClick={() => setBudgetOpen(true)}>
                    {budget > 0 ? "Edit budget" : "Set budget"}
                  </button>
                </div>
              }
            />
          </div>
        ) : (
          <div className="home-grid">
            <div className="home-main">
              <SpendCard stats={stats} budget={budget} onEditBudget={() => setBudgetOpen(true)} />

              <section className="card">
                <div className="card-head-inline">
                  <h2 className="card-title">Analytics</h2>
                  <select className="select-pill" aria-label="Chart range" value={view} onChange={(e) => setView(e.target.value)}>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
                <SpendBars data={bars.data} highlightKey={bars.highlight} height={230} />
              </section>
            </div>

            <div className="home-side">
              <section className="card card-flush">
                <div className="card-head">
                  <h2 className="card-title">Transactions</h2>
                  <Link to="/expenses" className="link">
                    View all
                  </Link>
                </div>
                <ul>
                  {expenses.slice(0, 6).map((e) => (
                    <li key={e.id} className="recent-row">
                      <CategoryIcon name={e.category} />
                      <div className="recent-main">
                        <span className="recent-name">{e.name}</span>
                        <span className="recent-meta">
                          {e.category}, {dayLabel(e.date)}
                        </span>
                      </div>
                      <span className="num recent-amount">{fmtINR(e.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card">
                <h2 className="card-title">Where it went</h2>
                <p className="card-note">{fmtMonth(stats.now, true)}</p>
                {stats.categories.length === 0 ? (
                  <p className="muted card-empty">No expenses recorded this month.</p>
                ) : (
                  <ul className="bars">
                    {stats.categories.map((c) => (
                      <li key={c.name} className="bar-row">
                        <CategoryIcon name={c.name} />
                        <div className="bar-main">
                          <div className="bar-head">
                            <span className="bar-name">{c.name}</span>
                            <span className="num bar-value">{fmtINR(c.value)}</span>
                          </div>
                          <div className="bar-track">
                            <span className="bar-fill" style={{ width: `${Math.max(c.share, 2)}%`, background: c.color }} />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </DataGate>
      {budgetOpen && <BudgetModal onClose={() => setBudgetOpen(false)} />}
    </>
  );
}
