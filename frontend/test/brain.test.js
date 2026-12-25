import test from "node:test";
import assert from "node:assert/strict";
import { trainIntent, predictIntent } from "../src/lib/intent.js";
import { fromGemini, isEasy } from "../src/lib/brain.js";

// Sentences that are not in the training examples.
const unseen = [
  ["120 for auto", "add"], ["spent 60 on coffee", "add"], ["delete the movie ticket", "delete"],
  ["remove groceries", "delete"], ["change petrol amount to 500", "edit"], ["rename lunch to dinner", "edit"],
  ["when did i visit the dentist", "search"], ["find the uber expense", "search"],
  ["how much did i spend yesterday", "total"], ["total on shopping", "total"],
];

test("intent model accuracy", () => {
  const model = trainIntent();
  const correct = unseen.filter(([text, want]) => predictIntent(model, text).intent === want).length;
  console.log(`intent accuracy ${correct}/${unseen.length}`);
  assert.ok(correct >= 8);
});

test("bad Gemini output is rejected", () => {
  assert.equal(fromGemini({ intent: "add", name: "x", amount: -5 }, []).type, "unknown");
});

test("weekday dates go to Gemini", () => {
  const cmd = { type: "add", spoken: { name: "Haircut" } };
  assert.equal(isEasy(cmd, { intent: "add", confidence: 0.9 }, "130 for haircut on sunday"), false);
});
