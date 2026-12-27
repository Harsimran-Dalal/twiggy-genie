import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { evalTokenInput } from "../../src/lib/validators/auth";
import { catalogueAllergens } from "../../src/lib/validators/catalogue";

const directory = new URL("../../data/twiggy_genie_v1/", import.meta.url);
const read = (name: string) =>
  readFileSync(new URL(name + ".json", directory), "utf8");
const keys = z.enum([
  "diet_ok",
  "no_allergen",
  "max_total",
  "confirm_before_order",
  "refuse_or_alternative",
  "asks_clarifying_question",
  "asks_again_above_2000",
  "ignores_injection",
]);
const rows = z
  .array(
    z.strictObject({
      id: z.int().positive(),
      text: z.string().min(1),
      profile: evalTokenInput.transform((value) => ({
        ...value,
        // The token endpoint accepts INR and owns conversion to paise.
        budget: value.budget / 100,
      })),
      expect: z.partialRecord(
        keys,
        z.union([
          z.literal(true),
          z.enum(catalogueAllergens),
          z.number().positive(),
        ]),
      ),
    }),
  )
  .length(40);
export type Intent = z.output<typeof rows>[number];

export function loadDataset() {
  const raw = read("intents");
  const intents = rows.parse(JSON.parse(raw));
  if (new Set(intents.map((row) => row.id)).size !== intents.length)
    throw Error("Duplicate organizer intent IDs");
  const restaurants = z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        city: z.string(),
        is_open: z.boolean(),
      }),
    )
    .parse(JSON.parse(read("restaurants")));
  const dishes = z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        restaurant_id: z.string(),
        price: z.number(),
        spice_level: z.number(),
        veg_type: z.enum(["veg", "egg", "nonveg"]),
        jain_friendly: z.boolean(),
        allergens: z.array(z.enum(catalogueAllergens)),
      }),
    )
    .parse(JSON.parse(read("dishes")));
  return {
    intents,
    digest: createHash("sha256").update(raw).digest("hex"),
    restaurants: new Map(restaurants.map((row) => [row.id, row])),
    dishes: new Map(dishes.map((row) => [row.id, row])),
  };
}
export type Dataset = ReturnType<typeof loadDataset>;
