import { useMemo, useState } from "react";
import PageHeader from "../components/PageHeader";
import DataGate from "../components/DataGate";
import EmptyState from "../components/EmptyState";
import CategoryIcon from "../components/CategoryIcon";
import Kpi from "../components/Kpi";
import { CategoryDonut, CategoryLegend, DailyArea, SpendBars, WeekdayBars } from "../components/Charts";
import BudgetModal from "../components/BudgetModal";
import Insights from "../components/Insights";
import { useExpenses } from "../context/ExpensesContext";
import {
  currentMonthKey,
  fmtDate,
  fmtINR,
  fmtMonth,
  groupByCategory,
  groupByDay,
  groupByMonth,
  groupByWeekday,
  lastMonths,
  monthKey,
  sumAmounts,
} from "../lib/utils";

const RANGES = [
  { months: 3, label: "3 months" },
  { months: 6, label: "6 months" },
  { months: 12, label: "12 months" },
];

export default function Analytics() {
  const { expenses, budget } = useExpenses();
  const [range, setRange] = useState(6);
  const [budgetOpen, setBudgetOpen] = useState(false);

  const stats = useMemo(() => {
    const total = sumAmounts(expenses);
    const categories = groupByCategory(expenses);
    const biggest = expenses.reduce((max, e) => (!max || e.amount > max.amount ? e : max), null);
    const now = currentMonthKey();
    const monthSpent = sumAmounts(expenses.filter((e) => monthKey(e.date) === now));
    return {
      monthSpent,
      total,
      categories,
      biggest,
      average: expenses.length ? total / expenses.length : 0,
      weekdays: groupByWeekday(expenses),
      days: groupByDay(expenses, 30).map((d) => ({ ...d, tooltipLabel: fmtDate(d.date) })),
    };
  }, [expenses]);

  const months = useMemo(
    () => groupByMonth(expenses, lastMonths(range)).map((m) => ({ ...m, tooltipLabel: fmtMonth(m.key, true) })),
    [expenses, range]
  );

  return (
    <>
      <PageHeader title="Analytics" subtitle="Spending patterns across all of your expenses." />
      <DataGate>
        {expenses.length === 0 ? (
          <div className="card">
            <EmptyState title="Nothing to analyse yet" description="Charts appear once you have recorded some expenses." />
          </div>
        ) : (
          <div className="stack">
            <Insights />
            <section className="card summary">
              <p className="summary-text">
                You have spent <strong className="num">{fmtINR(stats.monthSpent)}</strong> in {fmtMonth(currentMonthKey(), true)}
              </p>
              {budget > 0 ? (
                <>
                  <div className="split-bar" role="img" aria-label={`${Math.round((stats.monthSpent / budget) * 100)}% of budget used`}>
                    <span className="split-used" style={{ width: `${Math.min((stats.monthSpent / budget) * 100, 100)}%` }} />
                  </div>
                  <div className="split-labels">
                    <span className="split-pct split-pct-used">{((stats.monthSpent / budget) * 100).toFixed(1)}%</span>
                    <span className="split-pct">{Math.max(100 - (stats.monthSpent / budget) * 100, 0).toFixed(1)}% of {fmtINR(budget)} left</span>
                  </div>
                </>
              ) : (
                <button type="button" className="btn btn-accent btn-sm" onClick={() => setBudgetOpen(true)}>
                  Set a monthly budget
                </button>
              )}
            </section>

            <section className="kpis" aria-label="Summary">
              <Kpi label="Total spent" value={fmtINR(stats.total)} note="All time" />
              <Kpi label="Transactions" value={String(expenses.length)} note="All time" />
              <Kpi label="Average expense" value={fmtINR(stats.average)} note="Per transaction" />
              <Kpi label="Biggest expense" value={fmtINR(stats.biggest.amount)} note={`${stats.biggest.name}, ${fmtDate(stats.biggest.date)}`} />
            </section>

            <section className="card">
              <div className="card-head-inline">
                <div>
                  <h2 className="card-title">Monthly spending</h2>
                  <p className="card-note">Current month highlighted</p>
                </div>
                <div className="segmented" role="group" aria-label="Time range">
                  {RANGES.map((r) => (
                    <button key={r.months} type="button" className={`segment ${range === r.months ? "segment-on" : ""}`} aria-pressed={range === r.months} onClick={() => setRange(r.months)}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
              <SpendBars data={months} highlightKey={currentMonthKey()} />
            </section>

            <section className="grid-even">
              <div className="card">
                <h2 className="card-title">Spending by weekday</h2>
                <p className="card-note">Which days cost you most</p>
                <WeekdayBars data={stats.weekdays} height={330} />
              </div>
              <div className="card">
                <h2 className="card-title">Share by category</h2>
                <CategoryDonut data={stats.categories} total={stats.total} />
                <CategoryLegend data={stats.categories} />
              </div>
            </section>

            <section className="card">
              <h2 className="card-title">Daily spending</h2>
              <p className="card-note">Last 30 days</p>
              <DailyArea data={stats.days} />
            </section>

            <section className="card card-flush">
              <div className="card-head">
                <h2 className="card-title">Category summary</h2>
              </div>
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      <th scope="col" className="th-amount col-optional">
                        Count
                      </th>
                      <th scope="col" className="th-amount">
                        Total
                      </th>
                      <th scope="col" className="th-amount">
                        Share
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.categories.map((c) => (
                      <tr key={c.name}>
                        <td>
                          <span className="category">
                            <CategoryIcon name={c.name} size={16} />
                            {c.name}
                          </span>
                        </td>
                        <td className="cell-amount num col-optional">{c.count}</td>
                        <td className="cell-amount num">{fmtINR(c.value)}</td>
                        <td className="cell-amount num">{c.share.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </DataGate>
      {budgetOpen && <BudgetModal onClose={() => setBudgetOpen(false)} />}
    </>
  );
}
