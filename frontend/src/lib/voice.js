// Turns a spoken sentence such as "75 for ticket to Lonavala" into form fields.
const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALE = { hundred: 100, thousand: 1000, k: 1000, lakh: 100000 };

// "two hundred and fifty" -> "250", "1.5 thousand" -> "1500"
function digits(text) {
  const out = [];
  let total = 0, part = null, joined = false;
  const flush = () => {
    if (part !== null) out.push(String(Math.round((total + part) * 100) / 100));
    if (joined) out.push("and");
    total = 0; part = null; joined = false;
  };
  for (const w of text.split(/\s+/)) {
    const value = /^\d+(\.\d+)?$/.test(w) ? Number(w) : SMALL.includes(w) ? SMALL.indexOf(w) : TENS[w];
    if (value !== undefined) {
      const fits = part !== null && ((part % 100 === 0 && part > 0) || joined || (part % 10 === 0 && part % 100 >= 20 && value < 10));
      if (part !== null && !fits && !(total && part === 0)) flush();
      part = (part || 0) + value; joined = false;
    } else if (SCALE[w] && part !== null) {
      if (w === "hundred") part *= 100;
      else { total += (part || 1) * SCALE[w]; part = 0; }
      joined = false;
    } else if (w === "and" && part !== null && (total || part >= 100)) joined = true;
    else { flush(); out.push(w); }
  }
  flush();
  return out.join(" ");
}

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseSpeech(transcript, now = new Date()) {
  let text = digits(String(transcript).toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/₹/g, " rs ").replace(/\.(?!\d)|[!?,]/g, " ").trim());

  let daysAgo = 0;
  for (const [phrase, n] of [["day before yesterday", 2], ["yesterday", 1], ["today", 0]]) {
    const re = new RegExp(`\\b${phrase}\\b`);
    if (re.test(text)) { daysAgo = n; text = text.replace(re, " "); break; }
  }
  const date = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo));

  // Prefer a number said with "rupees", then one next to "for", then the largest.
  const patterns = [/\b(?:rs|rupees?|inr) *(\d+(?:\.\d+)?)/, /(\d+(?:\.\d+)?) *(?:rs|rupees?|bucks)\b/, /\bfor (\d+(?:\.\d+)?)\b/, /(\d+(?:\.\d+)?) (?:for|on)\b/];
  let hit = patterns.map((p) => text.match(p)).find(Boolean);
  if (!hit) {
    const all = [...text.matchAll(/\b(\d+(?:\.\d+)?)\b/g)].sort((a, b) => b[1] - a[1]);
    hit = all[0];
  }
  const amount = hit ? String(Math.round(Number(hit[1]) * 100) / 100) : "";
  if (hit) text = text.replace(hit[0], (m) => (m.startsWith("for ") || / (for|on)$/.test(m) ? " for " : " "));

  let name = text
    .replace(/\b(rs|rupees?|inr)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:(?:i|add|spent|paid|pay|bought|for|on|of|a|an|the)\b ?)+/, "")
    .replace(/(?: ?\b(?:for|on|of|i paid|i spent))+$/, "")
    .trim()
    .replace(/^tickets? (?:to|for) (.+)$/, "$1 ticket");
  name = name.replace(/\b\p{L}/gu, (c) => c.toUpperCase()).slice(0, 100);

  return { amount, name, date };
}
