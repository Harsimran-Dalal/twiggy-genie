import { z } from "zod";
import { catalogueAllergens, catalogueCities } from "./catalogue";

export const diets = ["veg", "jain", "eggetarian", "nonveg"] as const;
export const diet = z.enum(diets);
export const city = z.enum(catalogueCities);
export const rupees = z
  .number()
  .min(0)
  .max(21_474_836.47)
  .refine((value) => /^\d+(?:\.\d{1,2})?$/.test(String(value)));
export const toPaise = (amount: number) => Math.round(amount * 100);
export type Allergen = (typeof catalogueAllergens)[number];

const aliases: Record<string, Allergen> = {
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  moongfali: "peanut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  tree_nuts: "tree_nut",
  milk: "dairy",
  milk_products: "dairy",
  eggs: "egg",
  soya: "soy",
  soybean: "soy",
  soybeans: "soy",
  soy_beans: "soy",
  shell_fish: "shellfish",
  shellfishes: "shellfish",
  wheat: "gluten",
};

export function normalizeAllergen(value: string) {
  const normalized = value.trim().toLowerCase().replace(/[ -]+/g, "_");
  return Object.hasOwn(aliases, normalized) ? aliases[normalized] : normalized;
}

export const allergens = z
  .array(
    z
      .string()
      .max(40)
      .refine(
        (value) =>
          z.enum(catalogueAllergens).safeParse(normalizeAllergen(value))
            .success,
        "Unknown allergen.",
      ),
  )
  .max(32);

export function canonicalAllergens(values: readonly string[]) {
  return [...new Set(values.map(normalizeAllergen))].sort();
}
