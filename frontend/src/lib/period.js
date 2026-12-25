// Reads the time period in a sentence, such as "last week" or "5 to 20 December".
const MONTHS = "january february march april may june july august september october november december".split(" ");
const WORDS = { one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const M = `(${MONTHS.join("|")})`;
const D = "(\\d{1,2})(?:st|nd|rd|th)?";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Returns { from, to, label, rest }, null when no period is said, or "unclear".
export function parsePeriod(text, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const monday = d - ((now.getDay() + 6) % 7);
  const day = (yy, mm, dd) => iso(new Date(yy, mm, dd));
  // With no year said, use the most recent one that is not in the future.
  const past = (dd, name, year) => {
    const mm = MONTHS.indexOf(name);
    const yy = year ? Number(year) : new Date(y, mm, dd) > now ? y - 1 : y;
    return day(yy, mm, Number(dd));
  };
  const rules = [
    [`${D} (?:to|and|till) ${D} (?:of )?${M}(?: (\\d{4}))?`, (x) => [past(x[1], x[3], x[4]), past(x[2], x[3], x[4])]],
    [`${D} (?:of )?${M} (?:to|and|till) ${D} (?:of )?${M}`, (x) => [past(x[1], x[2]), past(x[3], x[4])]],
    [`${D} (?:of )?${M}(?: (\\d{4}))?`, (x) => [past(x[1], x[2], x[3]), past(x[1], x[2], x[3])]],
    ["(?:last|past) (\\d+|one|two|three|four|five|six|seven|eight|nine|ten) (day|week|month)s?", (x) => {
      const n = Number(x[1]) || WORDS[x[1]];
      const from = x[2] === "month" ? day(y, m - n, d + 1) : day(y, m, d - n * (x[2] === "week" ? 7 : 1) + 1);
      return [from, iso(now)];
    }],
    ["day before yesterday", () => [day(y, m, d - 2), day(y, m, d - 2)]],
    ["yesterday", () => [day(y, m, d - 1), day(y, m, d - 1)]],
    ["today", () => [iso(now), iso(now)]],
    ["this week", () => [day(y, m, monday), iso(now)]],
    ["last week", () => [day(y, m, monday - 7), day(y, m, monday - 1)]],
    ["this month", () => [day(y, m, 1), day(y, m + 1, 0)]],
    ["last month", () => [day(y, m - 1, 1), day(y, m, 0)]],
    ["this year", () => [day(y, 0, 1), day(y, 11, 31)]],
    ["last year", () => [day(y - 1, 0, 1), day(y - 1, 11, 31)]],
    [`(?:in|of|for) ${M}(?: (\\d{4}))?`, (x) => {
      const mm = MONTHS.indexOf(x[1]);
      const yy = x[2] ? Number(x[2]) : mm > m ? y - 1 : y;
      return [day(yy, mm, 1), day(yy, mm + 1, 0)];
    }],
  ];
  for (const [pattern, range] of rules) {
    const found = text.match(new RegExp(`\\b${pattern}\\b`));
    if (!found) continue;
    const [from, to] = range(found);
    return { from, to, label: found[0].replace(/^(in|of|for) /, ""), rest: text.replace(found[0], " ") };
  }
  const hint = new RegExp(`\\d|\\b(week|weekend|month|year|since|between|ago|${M}|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`);
  return hint.test(text) ? "unclear" : null;
}

export function summarize(list, from = "", to = "9999") {
  const chosen = list.filter((e) => e.date >= from && e.date.slice(0, 10) <= to);
  const byCategory = {};
  chosen.forEach((e) => (byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount)));
  return { list: chosen, count: chosen.length, sum: chosen.reduce((s, e) => s + Number(e.amount), 0), byCategory };
}
