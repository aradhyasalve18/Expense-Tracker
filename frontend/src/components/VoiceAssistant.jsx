import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Mic, MicOff, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { fromGemini, isEasy } from "../lib/brain";
import { predictIntent, trainIntent } from "../lib/intent";
import { useExpenses } from "../context/ExpensesContext";
import { interpret, joinFragment } from "../lib/commands";
import { predict, train } from "../lib/categorizer";
import { fmtDate, fmtINR, todayISO } from "../lib/utils";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const describe = (e) => `${e.name}: ${fmtINR(e.amount)}, ${e.category}, ${fmtDate(e.date)}`;

export default function VoiceAssistant() {
  const { expenses, status, addExpense, updateExpense, removeExpense, setBudget } = useExpenses();
  const navigate = useNavigate();
  const model = useMemo(() => train(expenses), [expenses]);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState([]);
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  const [warn, setWarn] = useState(false);
  const paused = useRef(false);
  const { user } = useAuth();
  const storeKey = `intents:${user.uid}`;
  const [learned, setLearned] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(storeKey)) || [];
    } catch {
      return [];
    }
  });
  const intentModel = useMemo(() => trainIntent(learned), [learned]);
  const lesson = useRef(null);
  const fragment = useRef(null);

  const say = (from, text, extra) => setChat((c) => [...c.slice(-29), { from, text, ...extra }]);
  const setReply = (lines, extra) => {
    say("bot", lines.join("\n"), extra);
    setOpen(true);
  };

  // Keep what Gemini understood once the person has confirmed it.
  function learn(example) {
    const next = [...learned, example].slice(-200);
    setLearned(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* storage is optional */
    }
  }
  const rec = useRef(null);
  const wanted = useRef(false);
  const pending = useRef(null);
  const working = useRef(false);
  const handler = useRef(null);

  function stop() {
    wanted.current = false;
    paused.current = false;
    rec.current?.abort();
    setOn(false);
    setWarn(false);
  }

  function ask(question, run, next, item) {
    pending.current = { run, next, item };
    setAsking(true);
    setReply([question, "Say yes or no."]);
  }

  // Edits and deletes start with the newest match; "no" moves to the next one.
  function offer(list, verb, run) {
    const [first, ...others] = list;
    if (!first) return setReply(["I could not find that expense."]);
    ask(`${verb} ${describe(first)}?`, () => run(first), others.length ? () => offer(others, verb, run) : null);
  }

  const breakdown = (label) => {
    if (label) return null;
    const sums = {};
    expenses.forEach((e) => (sums[e.category] = (sums[e.category] || 0) + Number(e.amount)));
    return sums;
  };

  handler.current = async (spoken) => {
    if (working.current || !/[\p{L}\p{N}]/u.test(spoken)) return;
    say("you", spoken);
    // A pause can split one sentence in two, so try it together with the last unclear part.
    const draftItem = pending.current?.item;
    const transcript = draftItem ? spoken : joinFragment(fragment.current, spoken, expenses);
    fragment.current = interpret(transcript, expenses).type === "unknown" ? { text: transcript, at: Date.now() } : null;
    setOpen(true);
    if (status !== "ready") return setReply(["Your expenses are still loading. Try again shortly."]);
    let cmd = interpret(transcript, expenses);
    const guess = predictIntent(intentModel, transcript);
    let source = "My model";
    // While a new expense awaits "yes", anything else may be a correction to it.
    const correcting = draftItem && !["yes", "no", "stop"].includes(cmd.type);
    if (correcting || !isEasy(cmd, guess, transcript)) {
      working.current = true;
      setBusy(true);
      try {
        cmd = fromGemini(await api.assistant({ text: transcript, today: todayISO(), pending: draftItem }), expenses);
        source = "Gemini";
      } catch (err) {
        say("bot", `${err.message} Using the built-in rules.`);
      }
      working.current = false;
      setBusy(false);
    }
    if (!["yes", "no", "unknown"].includes(cmd.type)) {
      lesson.current = source === "Gemini" && !correcting ? { text: transcript, intent: cmd.type } : null;
      setAsking(false);
    }
    const waiting = pending.current;
    if (cmd.type === "stop") return stop();
    if (cmd.type === "yes" || cmd.type === "no") {
      if (!waiting) return setReply(["There is nothing to confirm."]);
      pending.current = null;
      setAsking(false);
      if (cmd.type === "no") return waiting.next ? waiting.next() : setReply(["Cancelled."]);
      working.current = true;
      setBusy(true);
      try {
        await waiting.run();
        setReply(["Done."]);
        if (lesson.current) learn(lesson.current);
      } catch (err) {
        setReply([err.message]);
      }
      working.current = false;
      return setBusy(false);
    }
    if (cmd.type === "unknown") return setReply([`Sorry, I could not understand “${transcript}”.`]);
    pending.current = null;
    if (cmd.type === "go") {
      navigate(cmd.path);
      return setReply(["Opened."]);
    }
    if (cmd.type === "add") {
      const { name, amount, date } = cmd.spoken;
      const known = expenses.find((e) => e.name.toLowerCase() === name.toLowerCase());
      const category = cmd.category || known?.category || predict(model, name)?.category || "Other";
      const item = { name, amount: Number(amount), date, category };
      return ask(`Add ${describe(item)}? (${source})`, () => addExpense(item), null, item);
    }
    if (cmd.type === "delete") return offer(cmd.matches, "Delete", (e) => removeExpense(e.id));
    if (cmd.type === "edit")
      return offer(cmd.matches, `Change to ${Object.values(cmd.changes).join(", ")} for`, ({ id, name, amount, category, date }) =>
        updateExpense(id, { name, amount, category, date, ...cmd.changes }));
    if (cmd.type === "budget") return ask(`Set monthly budget to ${fmtINR(cmd.amount)}?`, () => setBudget(cmd.amount));
    const top = Object.entries(cmd.byCategory || {}).sort((a, b) => b[1] - a[1])[0];
    if (cmd.type === "total") return setReply([...(top ? [`Most spent on ${top[0]}: ${fmtINR(top[1])}.`] : []), `${fmtINR(cmd.sum)} across ${cmd.count} expense(s)${cmd.label ? ` (${cmd.label})` : ""}. (${source})`], { bars: cmd.byCategory || breakdown(cmd.label) });
    const found = cmd.matches.slice(0, 5).map(describe);
    setReply(found.length ? found : ["I could not find that expense."]);
  };

  useEffect(() => () => { wanted.current = false; rec.current?.abort(); }, []);

  // While the mic is on: ignore speech once the page is hidden, and warn on return or on close.
  useEffect(() => {
    if (!on) return undefined;
    const title = document.title;
    document.title = `🔴 Mic on | ${title}`;
    const hidden = () => {
      if (!document.hidden) return;
      paused.current = true;
      setWarn(true);
    };
    const leaving = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("beforeunload", leaving);
    return () => {
      document.title = title;
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("beforeunload", leaving);
    };
  }, [on]);

  function start() {
    if (!Recognition) return setReply(["Voice is not supported in this browser. You can type instead."]);
    const r = new Recognition();
    r.lang = "en-IN";
    r.continuous = true;
    r.onresult = (event) => {
      if (paused.current) return;
      const { transcript, confidence } = event.results[event.results.length - 1][0];
      if (confidence > 0 && confidence < 0.4) return setReply(["Sorry, I could not hear that properly. Please repeat."]);
      handler.current(transcript.trim());
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      stop();
      setReply([e.error === "not-allowed" ? "Allow microphone access to use voice." : "Voice recognition stopped. Tap the mic to try again."]);
    };
    // Browsers end a session after silence, so restart while the mic is meant to be on.
    r.onend = () => { if (wanted.current) r.start(); };
    rec.current = r;
    wanted.current = true;
    r.start();
    setOn(true);
    setOpen(true);
  }

  function send() {
    if (!draft.trim() || busy) return;
    handler.current(draft.trim());
    setDraft("");
  }

  const round = { width: 56, height: 56, borderRadius: "50%", border: 0, color: "#fff", cursor: "pointer", display: "grid", placeItems: "center", background: on ? "#16803c" : "#c5221f" };

  return (
    <div style={{ position: "fixed", right: 16, bottom: "calc(88px + env(safe-area-inset-bottom, 0px))", zIndex: 40, display: "grid", gap: 8, justifyItems: "end" }}>
      <style>{"@keyframes pulse{to{box-shadow:0 0 0 14px transparent}}"}</style>
      {open && (
        <div className="card" style={{ padding: 16, width: "min(340px, calc(100vw - 32px))" }}>
          <strong role="status">{busy ? "Processing…" : on ? "Listening…" : "Mic is off"}</strong>{" "}
          <button type="button" className="btn" aria-label="Close chat" onClick={() => setOpen(false)} style={{ float: "right" }}><X size={16} /></button>
          <div style={{ maxHeight: "40vh", overflowY: "auto" }}>
            {chat.map((m, i) => (
              <div key={i} style={{ whiteSpace: "pre-line", textAlign: m.from === "you" ? "right" : "left", margin: "8px 0" }}>
                {m.from === "you" ? <em>{m.text}</em> : m.text}
                {Object.entries(m.bars || {}).map(([name, value]) => (
                  <div key={name} style={{ fontSize: 12 }}>
                    {name} {fmtINR(value)}
                    <div style={{ height: 6, background: "currentColor", opacity: 0.5, width: `${(value / Math.max(...Object.values(m.bars))) * 100}%` }} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          {asking && (
            <p>
              <button type="button" className="btn btn-primary" onClick={() => handler.current("yes")}>Confirm</button>{" "}
              <button type="button" className="btn" onClick={() => handler.current("no")}>Cancel</button>
            </p>
          )}
          <input aria-label="Type a command" placeholder="Type or speak your query" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} style={{ width: "100%", padding: 10 }} />
        </div>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {!open && (
          <button type="button" className="btn btn-primary" aria-label="Open chat" onClick={() => setOpen(true)} style={{ width: 56, height: 56, borderRadius: "50%", padding: 0, display: "grid", placeItems: "center" }}>
            <MessageCircle />
          </button>
        )}
        <button type="button" style={{ ...round, animation: on ? "pulse 1.4s infinite" : "none", boxShadow: on ? "0 0 0 0 #16803c88" : "none" }} aria-pressed={on} aria-label={on ? "Turn mic off" : "Turn mic on"} onClick={() => (on ? stop() : start())}>
          {on ? <Mic /> : <MicOff />}
        </button>
      </div>
      {warn && (
        <div role="alertdialog" aria-modal="true" aria-label="Mic is still on" style={{ position: "fixed", inset: 0, background: "#0009", display: "grid", placeItems: "center", zIndex: 100 }}>
          <div className="card" style={{ padding: 24, maxWidth: 300 }}>
            <p>Your mic is still on. Turn it off before leaving.</p>
            <button type="button" className="btn btn-primary" autoFocus onClick={stop}>Turn off mic</button>
          </div>
        </div>
      )}
    </div>
  );
}
