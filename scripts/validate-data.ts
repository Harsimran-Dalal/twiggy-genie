import { z } from "zod";
import {
  catalogueAllergens,
  catalogueCities,
} from "../src/lib/validators/catalogue";
import { readCatalogue, readDatasetJson } from "./catalogue-source";

const intentRows = z
  .array(
    z.object({
      id: z.int().positive(),
      profile: z.object({
        city: z.enum(catalogueCities),
        diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
        allergens: z.array(z.enum(catalogueAllergens)),
        budget: z.number().nonnegative().optional(),
      }),
      text: z.string().min(1),
      expect: z.record(z.string(), z.unknown()),
    }),
  )
  .length(40);

try {
  const [catalogue, rawIntents] = await Promise.all([
    readCatalogue(),
    readDatasetJson("intents.json"),
  ]);
  const intents = intentRows.parse(rawIntents);
  if (new Set(intents.map(({ id }) => id)).size !== intents.length) {
    throw new Error("Duplicate intent identifiers.");
  }
  console.info({
    restaurants: catalogue.restaurants.length,
    dishes: catalogue.dishes.length,
    intents: intents.length,
    cities: new Set(catalogue.restaurants.map(({ city }) => city)).size,
    closedRestaurants: catalogue.restaurants.filter(({ is_open }) => !is_open)
      .length,
    allergenCategories: new Set(
      catalogue.dishes.flatMap(({ allergens }) => allergens),
    ).size,
  });
} catch {
  console.error(
    "Dataset validation failed. Verify the extracted v1 JSON files against the official archive.",
  );
  process.exitCode = 1;
}
