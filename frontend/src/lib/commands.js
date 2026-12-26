import { parseSpeech } from "./voice.js";
import { parsePeriod, summarize } from "./period.js";

const CATS = ["food", "transport", "shopping", "entertainment", "health", "utilities", "other"];
const FILLER = new Set("when did i go went gone to watch see saw buy bought eat ate pay paid spend spent the a an my me of for on was is it that show find search get tell about details detail expense expenses entry please have had do can you how much".split(" "));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const words = (s) => String(s).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const close = (a, b) => a === b || (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a)));

// Best-matching expenses for a spoken phrase, newest first.
export function findExpenses(expenses, phrase) {
  const query = words(phrase).filter((w) => !FILLER.has(w));
  if (!query.length) return [];
  const scored = expenses.map((e) => {
    const name = words(e.name);
    return [e, query.filter((q) => name.some((n) => close(n, q))).length / query.length];
  });
  const best = Math.max(0, ...scored.map(([, s]) => s));
  if (best < 0.5) return [];
  return scored.filter(([, s]) => s === best).map(([e]) => e).sort((a, b) => b.date.localeCompare(a.date));
}

export function interpret(transcript, expenses, now = new Date()) {
  const text = String(transcript).toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/₹/g, "").replace(/[?!]|\.(?!\d)/g, "").trim();
  let m;
  if (/^(stop|stop listening|close( the)? mic|mic off)$/.test(text)) return { type: "stop" };
  if (/^(yes|yeah|confirm|save|save it|do it|ok|okay)$/.test(text)) return { type: "yes" };
  if (/^(no|cancel|nope|don't)$/.test(text)) return { type: "no" };
  if ((m = text.match(/^(?:open|go to|show)(?: me)?(?: the| my)? (home|dashboard|expenses|analytics|account)(?: page)?$/)))
    return { type: "go", path: ["home", "dashboard"].includes(m[1]) ? "/" : `/${m[1]}` };

  if (/\bbudget\b/.test(text) && /\b(set|change|update)\b/.test(text)) {
    const { amount } = parseSpeech(text.replace(/.*\bbudget\b( to)?/, ""), now);
    return amount ? { type: "budget", amount: Number(amount) } : { type: "unknown" };
  }

  if ((m = text.match(/^(?:delete|remove) (.+)$/))) return { type: "delete", matches: findExpenses(expenses, m[1]) };

  if ((m = text.match(/^rename (.+?) to (.+)$/)))
    return { type: "edit", matches: findExpenses(expenses, m[1]), changes: { name: cap(m[2]) } };

  if ((m = text.match(/^(?:change|edit|update) (?:the )?(?:(amount|price|category|date) (?:of|for) )?(.+?)(?: (amount|price|category|date))? to (.+)$/))) {
    const field = m[1] || m[3];
    const value = m[4];
    const changes = {};
    if (field === "category" || (!field && CATS.includes(value))) {
      if (!CATS.includes(value)) return { type: "unknown" };
      changes.category = cap(value);
    } else if (field === "date" || value === "today" || value.includes("yesterday")) {
      if (!/today|yesterday/.test(value)) return { type: "unknown" };
      changes.date = parseSpeech(value, now).date;
    } else {
      const { amount } = parseSpeech(value, now);
      if (!amount) return { type: "unknown" };
      changes.amount = Number(amount);
    }
    return { type: "edit", matches: findExpenses(expenses, m[2]), changes };
  }

  const summary = /\b(analysis|analyse|analyze|summary|summarise|summarize|breakdown|spendings)\b|\b(where|what)\b.*\bmost\b/.test(text);
  if (summary || /\b(how much|total)\b/.test(text)) {
    let period = parsePeriod(text, now);
    if (period === "unclear") return { type: "unknown" };
    // An analysis with no period means this month; a total means everything.
    if (!period && summary) period = { ...parsePeriod("this month", now), rest: text };
    let list = expenses;
    const rest = (period?.rest ?? text).replace(/\b(most|where|total|in|on|from|between|so far|all time)\b/g, " ");
    const category = CATS.find((c) => words(rest).includes(c));
    if (category) list = list.filter((e) => e.category === cap(category));
    else if (!summary && words(rest).some((w) => !FILLER.has(w))) list = findExpenses(list, rest);
    const result = summarize(list, period?.from, period?.to);
    return { type: "total", summary, label: [category, period?.label || "all time"].filter(Boolean).join(", "), count: result.count, sum: result.sum, byCategory: result.byCategory };
  }

  if (/^(when|show|find|search|details|tell)\b/.test(text)) return { type: "search", matches: findExpenses(expenses, text) };

  const spoken = parseSpeech(transcript, now);
  return spoken.amount && spoken.name ? { type: "add", spoken } : { type: "unknown" };
}

export function joinFragment(previous, text, expenses, now = Date.now()) {
  if (!previous || now - previous.at > 15000 || interpret(text, expenses).type !== "unknown") return text;
  const joined = `${previous.text} ${text}`;
  return interpret(joined, expenses).type === "unknown" ? text : joined;
}
