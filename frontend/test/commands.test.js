import test from "node:test";
import assert from "node:assert/strict";
import { interpret, joinFragment } from "../src/lib/commands.js";

const now = new Date(2026, 11, 25);
const list = [
  { id: "1", name: "Avengers Doomsday", amount: 350, category: "Entertainment", date: "2026-12-18" },
  { id: "2", name: "Lunch", amount: 120, category: "Food", date: "2026-12-25" },
];
const run = (said) => interpret(said, list, now);

test("search", () => assert.equal(run("When did I go to watch Avengers Doomsday?").matches[0].id, "1"));
test("delete", () => assert.equal(run("delete lunch").matches[0].id, "2"));
test("edit amount", () => assert.deepEqual(run("change lunch amount to 150").changes, { amount: 150 }));
test("edit category", () => assert.deepEqual(run("change category of lunch to health").changes, { category: "Health" }));
test("total", () => assert.equal(run("how much did I spend this month").sum, 470));
test("add", () => assert.equal(run("75 for ticket to Lonavala").spoken.name, "Lonavala Ticket"));
test("gibberish", () => assert.equal(run("blah blah").type, "unknown"));

test("a sentence split by a pause is joined", () => {
  const joined = joinFragment({ text: "Haircut.", at: Date.now() }, "For ₹130.", list);
  const { name, amount } = interpret(joined, list, now).spoken;
  assert.deepEqual([name, amount], ["Haircut", "130"]);
});

test("analysis request gives a monthly summary", () => {
  const result = run("Can you give me analysis of this month's endings?");
  assert.deepEqual([result.type, result.sum, result.byCategory.Food], ["total", 470, 120]);
});

test("totals work for different periods", () => {
  assert.equal(run("how much did I spend today").sum, 120);
  assert.equal(run("how much did I spend last week").sum, 350);
  assert.equal(run("analysis from 15 to 20 december").sum, 350);
  assert.equal(run("summary of the last 3 days").sum, 120);
  assert.equal(run("total in 2025 weekend").type, "unknown");
});

test("where did I spend most", () => {
  const result = run("where did i spent most in");
  assert.deepEqual([result.type, result.byCategory.Entertainment], ["total", 350]);
});
