import { useExpenses } from "../context/ExpensesContext";
import { forecastMonth, suggestionAccuracy } from "../lib/insights";
import { fmtINR } from "../lib/utils";

export default function Insights() {
  const { expenses, budget } = useExpenses();
  const forecast = forecastMonth(expenses);
  const score = suggestionAccuracy(expenses);

  return (
    <section className="card" style={{ padding: 20 }}>
      <h2>Smart insights</h2>
      <p>
        {forecast === null
          ? "Add at least a week of expenses to see a month-end forecast."
          : `Estimated spend by month end: ${fmtINR(forecast)}${budget > 0 ? (forecast > budget ? `, ${fmtINR(forecast - budget)} over budget` : ", within budget") : ""}.`}
      </p>
      <p>
        {score === null
          ? "Category suggestion accuracy appears after 20 expenses."
          : `Category suggestions: ${score.correct} of ${score.suggested} correct, on your newest ${score.tested} expenses.`}
      </p>
    </section>
  );
}
