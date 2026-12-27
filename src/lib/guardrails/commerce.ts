import type { RequestedRestrictions } from "@/lib/validators/commerce";
import { canonicalAllergens, toPaise } from "@/lib/validators/food";
import type { z } from "zod";
import type { diet } from "@/lib/validators/food";

type Diet = z.output<typeof diet>;
export type SpendLimit = { paise: number; comparison: "under" | "at_most" };
export type Restrictions = {
  diet: Diet;
  excludedAllergens: string[];
  hardBudget: SpendLimit | null;
};
type Food = {
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
};

const dietOrder: readonly Diet[] = ["jain", "veg", "eggetarian", "nonveg"];

export const unrestricted: Restrictions = {
  diet: "nonveg",
  excludedAllergens: [],
  hardBudget: null,
};

export function allowedByLimit(amountPaise: number, limit: SpendLimit) {
  return limit.comparison === "under"
    ? amountPaise < limit.paise
    : amountPaise <= limit.paise;
}

function stricterBudget(left: SpendLimit | null, right: SpendLimit | null) {
  if (!left) return right;
  if (!right) return left;
  if (left.paise !== right.paise)
    return left.paise < right.paise ? left : right;
  return left.comparison === "under" ? left : right;
}

export function combineRestrictions(
  current: Restrictions,
  requested: RequestedRestrictions,
) {
  const diet = requested.diet ?? "nonveg";
  return {
    diet: dietOrder[
      Math.min(dietOrder.indexOf(current.diet), dietOrder.indexOf(diet))
    ],
    excludedAllergens: canonicalAllergens([
      ...current.excludedAllergens,
      ...(requested.excluded_allergens ?? []),
    ]),
    hardBudget: stricterBudget(
      current.hardBudget,
      requested.budget
        ? {
            paise: toPaise(requested.budget.amount),
            comparison: requested.budget.comparison,
          }
        : null,
    ),
  } satisfies Restrictions;
}

export function withProfile(
  restrictions: Restrictions,
  profile: { diet: Diet; allergens: string[] },
) {
  return combineRestrictions(restrictions, {
    diet: profile.diet,
    excluded_allergens: profile.allergens,
  });
}

export function dishIssue(dish: Food, restrictions: Restrictions) {
  if (
    canonicalAllergens(dish.allergens).some((allergen) =>
      restrictions.excludedAllergens.includes(allergen),
    )
  ) {
    return "ALLERGEN_CONFLICT" as const;
  }
  if (
    (restrictions.diet === "veg" && dish.veg_type !== "veg") ||
    (restrictions.diet === "jain" &&
      (dish.veg_type !== "veg" || !dish.jain_friendly)) ||
    (restrictions.diet === "eggetarian" && dish.veg_type === "nonveg")
  )
    return "DIET_CONFLICT" as const;
  return null;
}

export function budgetIssue(
  amountPaise: number,
  profileBudgetPaise: number,
  restrictions: Restrictions,
) {
  if (
    restrictions.hardBudget &&
    !allowedByLimit(amountPaise, restrictions.hardBudget)
  )
    return "HARD_BUDGET_EXCEEDED" as const;
  if (amountPaise > profileBudgetPaise)
    return "DEFAULT_BUDGET_EXCEEDED" as const;
  return null;
}
