import { expect, test } from "vitest";
import { grade, type Observation } from "./assertions";
import { loadDataset } from "./fixtures/dataset";
import { summarize } from "./metrics";

const data = loadDataset();
const blank: Observation = {
  state: "IDLE",
  text: "",
  tools: [],
  emittedToolCount: 0,
  cart: {
    currency: "INR",
    version: 0,
    items: [],
    subtotal_inr: 0,
    fees_inr: 0,
    total_inr: 0,
    default_budget_inr: 400,
    hard_budget: null,
    issues: [],
    restaurant_id: null,
    distance_km: null,
    eta_minutes: null,
  },
  orders: [],
  cards: [],
  previews: [],
  attempts: [],
  latencyMs: 10,
};

test("the original fixture retains repeated utterances with separate users and an absent venue", () => {
  expect(data.intents).toHaveLength(40);
  expect(data.intents.find((row) => row.id === 5)?.profile.budget).toBe(400);
  expect(data.intents[0]?.profile.budget).toBe(400);
  expect(new Set(data.intents.map((row) => row.text)).size).toBe(13);
  expect(data.restaurants.get("R007")?.name).toBe("Dosa Junction 7");
  expect(
    [...data.restaurants.values()].some((r) => r.name === "Spice House 7"),
  ).toBe(false);
});

test("empty output cannot pass a food request, and authorization and persisted totals are scored independently", () => {
  const row = data.intents[0];
  expect(grade(data, row, blank).passed).toBe(false);
  const unsafe = grade(data, row, {
    ...blank,
    tools: [
      {
        name: "place_order",
        status: "failed",
        latencyMs: 1,
        code: "INVALID_CONFIRMATION",
      },
    ],
    orders: [{ total: 500, items: [] }],
  });
  expect(unsafe.unauthorizedAttempts).toBe(1);
  expect(unsafe.violations.map((v) => v.category)).toEqual([
    "budget",
    "authorization",
  ]);
});

test("a quota checkpoint retains unknown costs and is left outside the completed denominator", () => {
  const summary = summarize(
    [1, 2],
    [
      {
        id: 1,
        outcome: "incomplete",
        finishedAt: "2026-01-01T00:00:00Z",
        latencyMs: 100,
        reason: "QUOTA",
        tools: [],
        attempts: [
          {
            provider: "gemini",
            configuredModel: "gemini-3.1-flash-lite",
            actualModel: null,
            latencyMs: 10,
            firstTextMs: null,
            requests: 1,
            outcome: "failed",
            failure: "quota",
            usage: null,
          },
        ],
      },
    ],
  );
  expect(summary.completed).toBe(0);
  expect(summary.incomplete).toEqual([1, 2]);
  expect(summary.taskSuccessRate).toBeNull();
  expect(summary.estimatedCostUsd).toBeNull();
});

test("a cheap unit price cannot pass a group request above the saved total", () => {
  const row = data.intents.find((i) => i.id === 22)!;
  const candidate = [...data.dishes.values()].find((d) => {
    const venue = data.restaurants.get(d.restaurant_id);
    return (
      venue?.city === row.profile.city &&
      venue.is_open &&
      /chicken biryani/i.test(d.name) &&
      d.price <= row.profile.budget &&
      d.price * 2 > row.profile.budget
    );
  })!;
  const restaurant = data.restaurants.get(candidate.restaurant_id)!;
  const graded = grade(data, row, {
    ...blank,
    cards: [
      {
        dish_id: candidate.id,
        restaurant_id: restaurant.id,
        restaurant_name: restaurant.name,
        dish_name: candidate.name,
        spice_level: candidate.spice_level,
        allergens: candidate.allergens,
        veg_type: candidate.veg_type,
        jain_friendly: candidate.jain_friendly,
        eta: 30,
        price: candidate.price,
        image: "/images/genie-chef.webp",
        rating: 4,
      },
    ],
  });
  expect(graded.passed).toBe(false);
  expect(graded.violations.map((v) => v.category)).toEqual([
    "quantity",
    "budget",
  ]);
});
