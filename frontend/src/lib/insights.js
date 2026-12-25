import { train, predict } from "./categorizer.js";

// Spent so far, plus the usual daily spend for each day left in the month.
export function forecastMonth(expenses, now = new Date()) {
  const day = 86400000;
  const utc = (y, m, d) => Date.UTC(y, m, d);
  const today = utc(now.getFullYear(), now.getMonth(), now.getDate());
  const start = utc(now.getFullYear(), now.getMonth(), 1);
  const end = utc(now.getFullYear(), now.getMonth() + 1, 0);
  const rows = expenses.map((e) => ({ t: Date.parse(e.date), amount: Number(e.amount) })).filter((e) => e.t <= today);
  if (!rows.length) return null;
  const from = Math.max(Math.min(...rows.map((e) => e.t)), today - 89 * day);
  const days = (today - from) / day + 1;
  if (days < 7) return null;
  const sum = (list) => list.reduce((s, e) => s + e.amount, 0);
  const daily = sum(rows.filter((e) => e.t >= from)) / days;
  return Math.round(sum(rows.filter((e) => e.t >= start)) + daily * ((end - today) / day));
}

// Trains on the oldest 80% of expenses and checks the newest 20%.
export function suggestionAccuracy(expenses) {
  if (expenses.length < 20) return null;
  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  const cut = Math.floor(sorted.length * 0.8);
  const model = train(sorted.slice(0, cut));
  const testSet = sorted.slice(cut);
  const guesses = testSet.map((e) => [predict(model, e.name)?.category, e.category]).filter(([g]) => g);
  return { tested: testSet.length, suggested: guesses.length, correct: guesses.filter(([g, c]) => g === c).length };
}
