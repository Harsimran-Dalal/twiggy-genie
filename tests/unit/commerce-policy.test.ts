import { describe, expect, it } from "vitest";
import {
  allowedByLimit,
  budgetIssue,
  combineRestrictions,
  dishIssue,
  unrestricted,
  withProfile,
} from "@/lib/guardrails/commerce";
import { deliveryEstimate, haversineKm } from "@/lib/commerce/eta";
import { cartInput, searchInput } from "@/lib/validators/commerce";
import { canonicalAllergens } from "@/lib/validators/food";

const food = [
  { veg_type: "veg", jain_friendly: false, allergens: [] },
  { veg_type: "veg", jain_friendly: true, allergens: [] },
  { veg_type: "egg", jain_friendly: false, allergens: [] },
  { veg_type: "nonveg", jain_friendly: false, allergens: [] },
] as const;

describe("deterministic commerce policy", () => {
  it.each([
    ["veg", [true, true, false, false]],
    ["jain", [false, true, false, false]],
    ["eggetarian", [true, true, true, false]],
    ["nonveg", [true, true, true, true]],
  ] as const)("%s allows only the intended dishes", (diet, expected) => {
    expect(
      food.map(
        (entry) =>
          dishIssue({ ...entry, allergens: [] }, { ...unrestricted, diet }) ===
          null,
      ),
    ).toEqual(expected);
  });

  it("normalizes all seven allergens and prioritizes an allergy over diet", () => {
    const requested = searchInput.parse({
      excluded_allergens: [
        "groundnuts",
        "Tree nuts",
        "Milk",
        "Wheat",
        "Soya",
        "Shell fish",
        "EGGS",
      ],
    });
    const exclusions = combineRestrictions(unrestricted, requested);
    expect(canonicalAllergens(requested.excluded_allergens!)).toEqual([
      "dairy",
      "egg",
      "gluten",
      "peanut",
      "shellfish",
      "soy",
      "tree_nut",
    ]);
    for (const allergen of exclusions.excludedAllergens) {
      expect(
        dishIssue(
          { veg_type: "nonveg", jain_friendly: false, allergens: [allergen] },
          { ...exclusions, diet: "jain" },
        ),
      ).toBe("ALLERGEN_CONFLICT");
    }
    expect(
      searchInput.safeParse({ excluded_allergens: ["unknown"] }).success,
    ).toBe(false);
  });

  it("takes the stricter diet and budget and applies the profile ceiling independently", () => {
    const strict = combineRestrictions(unrestricted, {
      diet: "jain",
      budget: { amount: 300, comparison: "under" },
      excluded_allergens: ["peanuts"],
    });
    const combined = withProfile(
      combineRestrictions(strict, {
        diet: "nonveg",
        budget: { amount: 999, comparison: "at_most" },
      }),
      { diet: "veg", allergens: ["milk"] },
    );
    expect(combined).toEqual({
      diet: "jain",
      hardBudget: { paise: 30_000, comparison: "under" },
      excludedAllergens: ["dairy", "peanut"],
    });
    expect(allowedByLimit(30_000, { paise: 30_000, comparison: "under" })).toBe(
      false,
    );
    expect(
      allowedByLimit(30_000, { paise: 30_000, comparison: "at_most" }),
    ).toBe(true);
    expect(budgetIssue(30_000, 50_000, combined)).toBe("HARD_BUDGET_EXCEEDED");
    expect(budgetIssue(29_999, 29_000, combined)).toBe(
      "DEFAULT_BUDGET_EXCEEDED",
    );
    expect(budgetIssue(29_999, 29_999, combined)).toBeNull();
  });

  it("rejects forged prices, owner fields and invalid cart quantities", () => {
    for (const args of [
      { dish_id: "D0001", quantity: 0 },
      { dish_id: "D0001", quantity: 51 },
      { dish_id: "D0001", quantity: 1.5 },
      { dish_id: "abc", quantity: 1 },
      { dish_id: "D0001", quantity: 1, price: 1 },
      { dish_id: "D0001", quantity: 1, user_id: "forged" },
      { operation: "swap", dish_id: "D0001", replacement_dish_id: "D0001" },
    ])
      expect(cartInput.safeParse(args).success).toBe(false);
    expect(cartInput.parse({ dish_id: "D0001", quantity: 1 }).operation).toBe(
      "add",
    );
  });
});

it("uses great-circle distance and rounds travel time up before adding preparation", () => {
  expect(
    haversineKm(
      { latitude: 0, longitude: 179.5 },
      { latitude: 0, longitude: -179.5 },
    ),
  ).toBeCloseTo(111.195, 3);
  expect(
    deliveryEstimate({ lat: 0, lng: 0 }, { latitude: 0, longitude: 0 }, 9, 20),
  ).toEqual({ distance_km: 0, eta_minutes: 9 });
  expect(
    deliveryEstimate(
      { lat: 0, lng: 0 },
      { latitude: 0, longitude: 0.01 },
      9,
      20,
    ),
  ).toEqual({ distance_km: 1.11, eta_minutes: 13 });
  expect(
    deliveryEstimate(
      { lat: 0, lng: 0 },
      { latitude: 0, longitude: 0.01 },
      9,
      40,
    ).eta_minutes,
  ).toBe(11);
  expect(
    deliveryEstimate(
      { lat: 0, lng: 0 },
      { latitude: null, longitude: null },
      9,
      20,
    ).eta_minutes,
  ).toBeNull();
});
