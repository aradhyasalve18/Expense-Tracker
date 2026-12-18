export const CATEGORIES = ["Food", "Transport", "Shopping", "Entertainment", "Health", "Utilities", "Other"];

export const CATEGORY_COLORS = {
  Food: "#FF6B35",
  Transport: "#7040E8",
  Shopping: "#2D2A6E",
  Entertainment: "#E8467C",
  Health: "#14B8A6",
  Utilities: "#F5A524",
  Other: "#9A98B8",
};

const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrFraction = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });

export function fmtINR(value) {
  const n = Math.round(Number(value) * 100) / 100;
  return (Number.isInteger(n) ? inrWhole : inrFraction).format(n);
}

export const fmtCompactINR = (value) => inrCompact.format(Number(value));

const pad = (n) => String(n).padStart(2, "0");

// Dates travel as "YYYY-MM-DD" strings and are never converted through UTC,
// so a date shows the same day in every time zone.
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(iso) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Fixed three-letter month names keep labels consistent across browsers.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDay(iso) {
  const d = parseISODate(iso);
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]}`;
}

export const fmtDate = (iso) => `${fmtDay(iso)} ${parseISODate(iso).getFullYear()}`;

export const monthKey = (iso) => iso.slice(0, 7);

export function fmtMonth(key, long = false) {
  const [y, m] = key.split("-").map(Number);
  if (long) return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

export function currentMonthKey() {
  return todayISO().slice(0, 7);
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

// Oldest first, ending with the current month.
export function lastMonths(count) {
  const now = currentMonthKey();
  return Array.from({ length: count }, (_, i) => shiftMonth(now, i - (count - 1)));
}

const round2 = (n) => Math.round(n * 100) / 100;

export const sumAmounts = (list) => round2(list.reduce((s, e) => s + Number(e.amount), 0));

export function groupByCategory(list) {
  const total = sumAmounts(list);
  return CATEGORIES.map((name) => {
    const items = list.filter((e) => e.category === name);
    const value = sumAmounts(items);
    return {
      name,
      value,
      count: items.length,
      share: total > 0 ? (value / total) * 100 : 0,
      color: CATEGORY_COLORS[name],
    };
  })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.value - a.value);
}

export function groupByMonth(list, keys) {
  return keys.map((key) => ({
    key,
    label: fmtMonth(key),
    total: sumAmounts(list.filter((e) => monthKey(e.date) === key)),
  }));
}

// One entry per day for the last `days` days, including days with no spending.
export function groupByDay(list, days = 30) {
  const today = parseISODate(todayISO());
  const totals = {};
  list.forEach((e) => {
    totals[e.date] = (totals[e.date] || 0) + Number(e.amount);
  });
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i));
    const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return { date: iso, label: fmtDay(iso), weekday: WEEKDAYS[(d.getDay() + 6) % 7], total: round2(totals[iso] || 0) };
  });
}

export function daysInMonth(key) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

// "Today", "Yesterday", otherwise a short weekday and date.
export function dayLabel(iso) {
  const today = todayISO();
  const yesterday = (() => {
    const d = parseISODate(today);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  })();
  if (iso === today) return "Today";
  if (iso === yesterday) return "Yesterday";
  const d = parseISODate(iso);
  const weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
  const sameYear = d.getFullYear() === Number(today.slice(0, 4));
  return `${weekday}, ${fmtDay(iso)}${sameYear ? "" : ` ${d.getFullYear()}`}`;
}

// Groups an already sorted list into consecutive days with a daily total.
export function groupByDate(list) {
  const groups = [];
  list.forEach((e) => {
    const last = groups[groups.length - 1];
    if (last && last.date === e.date) {
      last.items.push(e);
    } else {
      groups.push({ date: e.date, label: dayLabel(e.date), items: [e] });
    }
  });
  return groups.map((g) => ({ ...g, total: sumAmounts(g.items) }));
}


export function groupByWeekday(list) {
  const rows = WEEKDAYS.map((label) => ({ label, total: 0, count: 0 }));
  list.forEach((e) => {
    const row = rows[(parseISODate(e.date).getDay() + 6) % 7];
    row.total += Number(e.amount);
    row.count += 1;
  });
  return rows.map((r) => ({ ...r, total: round2(r.total), tooltipLabel: `${r.label}, ${r.count} ${r.count === 1 ? "expense" : "expenses"}` }));
}

// Every day of a month, for the calendar strip.
export function monthDays(key) {
  const [y, m] = key.split("-").map(Number);
  return Array.from({ length: daysInMonth(key) }, (_, i) => {
    const date = `${key}-${pad(i + 1)}`;
    return { date, day: i + 1, weekday: WEEKDAYS[(new Date(y, m - 1, i + 1).getDay() + 6) % 7] };
  });
}
