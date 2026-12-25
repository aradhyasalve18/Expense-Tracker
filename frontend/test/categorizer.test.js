import test from "node:test";
import assert from "node:assert/strict";
import { train, predict } from "../src/lib/categorizer.js";

const cases = [
  ["uber to office", "Transport"], ["dinner with friends", "Food"], ["electricity bill", "Utilities"],
  ["movie tickets", "Entertainment"], ["doctor visit", "Health"], ["new shoes", "Shopping"],
  ["petrol", "Transport"], ["jio recharge", "Utilities"], ["medicines", "Health"], ["zomato order", "Food"],
];

test("starter model on everyday descriptions", () => {
  const model = train();
  const hits = cases.filter(([text, want]) => predict(model, text)?.category === want);
  console.log(`accuracy ${hits.length}/${cases.length}`);
  assert.ok(hits.length >= 8);
});

test("learns from the person's own history", () => {
  const model = train([{ name: "Sharma ji", category: "Food" }]);
  assert.equal(predict(model, "sharma ji")?.category, "Food");
});

test("stays quiet on unknown or empty text", () => {
  assert.equal(predict(train(), "qzx"), null);
  assert.equal(predict(train(), ""), null);
});
