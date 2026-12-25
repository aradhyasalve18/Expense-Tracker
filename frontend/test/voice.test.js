import test from "node:test";
import assert from "node:assert/strict";
import { parseSpeech } from "../src/lib/voice.js";
import { train, predict } from "../src/lib/categorizer.js";
import { forecastMonth } from "../src/lib/insights.js";

const now = new Date(2026, 11, 23);
const cases = [
  ["75 for Ticket to Lonavala", "75", "Lonavala Ticket", "2026-12-23"],
  ["spent ₹1,200 on groceries yesterday", "1200", "Groceries", "2026-12-22"],
  ["two hundred and fifty rupees for lunch", "250", "Lunch", "2026-12-23"],
  ["2 coffees for 150", "150", "2 Coffees", "2026-12-23"],
  ["auto fare 60", "60", "Auto Fare", "2026-12-23"],
  ["lunch with friends", "", "Lunch With Friends", "2026-12-23"],
];
for (const [said, amount, name, date] of cases)
  test(said, () => assert.deepEqual(parseSpeech(said, now), { amount, name, date }));

test("Lonavala ticket is Transport", () => assert.equal(predict(train(), "Lonavala Ticket")?.category, "Transport"));

test("forecast", () => {
  const list = Array.from({ length: 23 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, amount: 100 }));
  assert.equal(forecastMonth(list, now), 3100);
  assert.equal(forecastMonth([], now), null);
});
