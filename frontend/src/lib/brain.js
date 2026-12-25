// Easy sentences stay on the device; the rest go to Gemini.
import { interpret, findExpenses } from "./commands.js";
import { predictIntent } from "./intent.js";
import { parseSpeech } from "./voice.js";
import { summarize } from "./period.js";

const CATEGORIES = ["Food", "Transport", "Shopping", "Entertainment", "Health", "Utilities", "Other"];

// The built-in rules cannot read these, so such sentences go to Gemini.
const HARD_DATE = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|january|february|march|april|june|july|august|september|october|november|december|last week|days? ago)\b/i;

export function isEasy(cmd, guess, text = "") {
  if (cmd.summary || ["yes", "no", "stop", "go", "budget"].includes(cmd.type)) return true;
  if (cmd.type === "add" && HARD_DATE.test(text)) return false;
  if (cmd.type !== guess.intent || guess.confidence < 0.6) return false;
  if (cmd.type === "add") return cmd.spoken.name.split(" ").length <= 4;
  return cmd.type === "total" || cmd.matches.length > 0;
}

export function fromGemini(g, expenses, now = new Date()) {
  const today = parseSpeech("today", now).date;
  const amount = Number(g.amount) > 0 ? Number(g.amount) : null;
  const category = CATEGORIES.includes(g.category) ? g.category : null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(g.date) ? g.date : null;
  const matches = () => findExpenses(expenses, g.query || "");

  if (g.intent === "add" && amount && g.name)
    return { type: "add", spoken: { name: String(g.name).slice(0, 100), amount, date: date || today }, category };
  if (g.intent === "delete") return { type: "delete", matches: matches() };
  if (g.intent === "search") return { type: "search", matches: matches() };
  if (g.intent === "edit") {
    const changes = Object.fromEntries(Object.entries({ name: g.name, amount, category, date }).filter(([, v]) => v));
    return Object.keys(changes).length ? { type: "edit", matches: matches(), changes } : { type: "unknown" };
  }
  if (g.intent === "total") {
    const valid = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
    const from = valid(g.from), to = valid(g.to);
    let list = category ? expenses.filter((e) => e.category === category) : expenses;
    if (g.query && !category) list = findExpenses(list, g.query);
    const result = summarize(list, from, to);
    const range = from || to ? `${from || "start"} to ${to || "now"}` : "all time";
    return { type: "total", label: [category, range].filter(Boolean).join(", "), count: result.count, sum: result.sum, byCategory: result.byCategory };
  }
  return { type: "unknown" };
}
