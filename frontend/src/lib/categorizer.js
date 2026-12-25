// Multinomial Naive Bayes over words and character trigrams.
// Starter examples cover new accounts; the person's own expenses count for more.
const SEED = {
  Food: "lunch dinner breakfast snacks tea chai coffee swiggy zomato pizza burger biryani restaurant cafe groceries milk vegetables fruits dominos thali juice",
  Transport: "uber ola rapido auto taxi cab bus metro train ticket petrol diesel fuel parking toll flight irctc",
  Shopping: "amazon flipkart myntra clothes shirt jeans shoes dress bag watch headphones mall furniture gift",
  Entertainment: "movie cinema netflix spotify hotstar game concert party bowling pvr inox subscription",
  Health: "medicine pharmacy doctor hospital clinic dentist gym medical tablets checkup apollo yoga",
  Utilities: "electricity water gas cylinder wifi internet broadband mobile recharge rent bill jio airtel maintenance",
};
const USER_WEIGHT = 5;

function features(text) {
  const words = String(text).toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  return words.flatMap((w) => {
    const padded = `^${w}$`;
    const grams = Array.from({ length: Math.max(0, padded.length - 2) }, (_, i) => `#${padded.slice(i, i + 3)}`);
    return [w, ...grams];
  });
}

export function train(expenses = []) {
  const classes = new Map();
  const vocab = new Set();
  const add = (label, text, weight) => {
    const c = classes.get(label) || { docs: 0, total: 0, counts: new Map() };
    c.docs += weight;
    for (const f of features(text)) {
      c.counts.set(f, (c.counts.get(f) || 0) + weight);
      c.total += weight;
      vocab.add(f);
    }
    classes.set(label, c);
  };
  for (const [label, words] of Object.entries(SEED)) words.split(" ").forEach((w) => add(label, w, 1));
  expenses.forEach((e) => add(e.category, e.name, USER_WEIGHT));
  return { classes, vocab };
}

// Returns { category, confidence }, or null when the model is not sure enough.
export function predict({ classes, vocab }, text, threshold = 0.6) {
  const found = features(text).filter((f) => vocab.has(f));
  if (found.length < 2) return null;
  // Class priors are left out so one heavily used category does not win by default.
  const scores = [...classes].map(([label, c]) => [
    label,
    found.reduce((s, f) => s + Math.log(((c.counts.get(f) || 0) + 0.1) / (c.total + 0.1 * vocab.size)), 0),
  ]);
  const max = Math.max(...scores.map(([, s]) => s));
  const sum = scores.reduce((t, [, s]) => t + Math.exp(s - max), 0);
  const [category] = scores.find(([, s]) => s === max);
  const confidence = 1 / sum;
  return confidence >= threshold ? { category, confidence } : null;
}
