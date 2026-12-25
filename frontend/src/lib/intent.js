// Our own model: a Naive Bayes classifier that decides what a sentence asks for.
const EXAMPLES = {
  add: "75 for ticket to lonavala|spent 200 on lunch|add 500 groceries|paid 90 for dosa|bought shoes for 1500|40 for tea|add expense 300 petrol|electricity bill 900",
  edit: "change lunch amount to 150|edit tea price to 20|update category of lunch to health|rename bus to metro|change the date of movie to yesterday|make lunch 200|correct the amount of petrol",
  delete: "delete lunch|remove the tea expense|erase yesterday movie|delete bus ticket|get rid of that coffee|remove last petrol entry|cancel the netflix expense",
  search: "when did i go to watch avengers|find my movie expense|show details of lunch|search petrol|when did i buy shoes|tell me about the doctor visit|what did i pay for the cab",
  total: "how much did i spend this month|total spent today|how much on food|what is my total for last month|where did my money go|how much have i spent on transport",
};
const tokens = (text) => {
  const w = String(text).toLowerCase().replace(/\d+(\.\d+)?/g, " num ").match(/\p{L}+/gu) || [];
  return ["^" + w[0], ...w, ...w.slice(1).map((x, i) => `${w[i]}_${x}`)];
};

export function trainIntent(learned = []) {
  const examples = Object.entries(EXAMPLES).flatMap(([intent, all]) => all.split("|").map((text) => ({ text, intent })));
  const classes = {};
  const vocab = new Set();
  for (const { text, intent } of [...examples, ...learned]) {
    const c = (classes[intent] ||= { total: 0, counts: {} });
    for (const t of tokens(text)) {
      c.counts[t] = (c.counts[t] || 0) + 1;
      c.total += 1;
      vocab.add(t);
    }
  }
  return { classes, vocab };
}

export function predictIntent({ classes, vocab }, text) {
  const found = tokens(text).filter((t) => vocab.has(t));
  const scores = Object.entries(classes).map(([intent, c]) => [
    intent,
    found.reduce((s, t) => s + Math.log(((Object.hasOwn(c.counts, t) ? c.counts[t] : 0) + 0.2) / (c.total + 0.2 * vocab.size)), 0),
  ]);
  const max = Math.max(...scores.map(([, s]) => s));
  const confidence = 1 / scores.reduce((t, [, s]) => t + Math.exp(s - max), 0);
  return { intent: scores.find(([, s]) => s === max)[0], confidence };
}
