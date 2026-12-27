import { expect, test } from "vitest";
import { discoveryIntent } from "@/lib/ai/discovery-intent";
import { constraintsFor } from "@/lib/ai/intent";
import { normalizeHinglish } from "@/lib/ai/hinglish";
import {
  allowedByLimit,
  budgetIssue,
  unrestricted,
} from "@/lib/guardrails/commerce";

test("under and up to use the paise boundary at each representative total", () => {
  for (const cap of [150, 300, 2000]) {
    for (const difference of [-1, 0, 1]) {
      const total = (cap + difference) * 100;
      expect(
        allowedByLimit(total, { paise: cap * 100, comparison: "under" }),
      ).toBe(difference < 0);
      expect(
        allowedByLimit(total, { paise: cap * 100, comparison: "at_most" }),
      ).toBe(difference <= 0);
      expect(budgetIssue(total, cap * 100, unrestricted)).toBe(
        difference > 0 ? "DEFAULT_BUDGET_EXCEEDED" : null,
      );
    }
  }
});

test("paraphrased food, written budgets, delivery and allergies normalize safely", () => {
  const input = normalizeHinglish(
    "Get me something hot and vegetarian below three hundred rupees",
  );
  expect(discoveryIntent(input)).toMatchObject({ light: false });
  expect(constraintsFor(input, {}).next).toMatchObject({
    diet: "veg",
    budget: { amount: 300, comparison: "under" },
    min_spice_level: 4,
  });
  const dinner = normalizeHinglish("I need dinner within half an hour");
  expect(discoveryIntent(dinner)).toMatchObject({ meal: "dinner" });
  expect(constraintsFor(dinner, {}).next.max_delivery_eta).toBe(30);
  expect(
    constraintsFor("please avoid groundnuts", {}).next.excluded_allergens,
  ).toEqual(["peanut"]);
  expect(
    constraintsFor("something sweet without nuts", {}).next.excluded_allergens,
  ).toEqual(["peanut", "tree_nut"]);
  expect(
    constraintsFor(normalizeHinglish("Anda nahi chahiye"), {}).next
      .excluded_allergens,
  ).toEqual(["egg"]);
});

test("groups distinguish exact dishes from meal requests and reject invalid counts", () => {
  expect(discoveryIntent("get food for ten people")).toMatchObject({
    quantity: 10,
  });
  expect(discoveryIntent("chicken biryani for two guests")).toMatchObject({
    dish: "chicken biryani",
    quantity: 2,
  });
  expect(discoveryIntent("find 100 paneer biryanis for the team")).toBe(
    "invalid_quantity",
  );
  expect(discoveryIntent("something nice")).toBeUndefined();
});
