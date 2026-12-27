import { expect, test } from "vitest";
import { mealWindow } from "@/lib/commerce/meal-time";
test("meal windows follow Kolkata time across UTC midnight and boundaries", () => {
  for (const [utc, expected] of [
    ["2026-01-01T23:30:00Z", "breakfast"],
    ["2026-01-02T05:29:00Z", "breakfast"],
    ["2026-01-02T05:30:00Z", "lunch"],
    ["2026-01-02T09:30:00Z", "snack"],
    ["2026-01-02T12:30:00Z", "dinner"],
  ])
    expect(mealWindow(new Date(utc))).toBe(expected);
});
