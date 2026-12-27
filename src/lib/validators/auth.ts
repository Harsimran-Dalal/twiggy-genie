import { z } from "zod";
import {
  allergens as allergenInput,
  canonicalAllergens,
  city,
  diet,
  rupees,
  toPaise,
} from "./food";

const email = z
  .string()
  .trim()
  .max(254)
  .pipe(z.email())
  .transform((value) => value.toLowerCase());
const password = z.string().min(1).max(128);
const name = z.string().trim().min(1).max(100);
const budget = rupees.transform(toPaise);
const allergens = allergenInput.transform(canonicalAllergens);

export { diets } from "./food";

export const signupInput = z.strictObject({
  name,
  email,
  password: password.min(12),
  city,
  diet,
});

export const loginInput = z.strictObject({ email, password });

export const evalTokenInput = z.strictObject({
  diet,
  allergens,
  city,
  budget: budget.prefault(400),
});

export const profileInput = z
  .strictObject({
    name: name.optional(),
    email: email.optional(),
    currentPassword: password.optional(),
    city: city.optional(),
    diet: diet.optional(),
    allergens: allergens.optional(),
    budget: budget.optional(),
    address: z.string().trim().min(1).max(500).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    preferredCuisines: z
      .array(z.string().trim().min(1).max(50))
      .max(12)
      .transform((values) => [
        ...new Map(
          values.map((value) => [value.toLowerCase(), value]),
        ).values(),
      ])
      .optional(),
  })
  .refine(
    ({ latitude, longitude }) =>
      (latitude === undefined && longitude === undefined) ||
      (latitude === null && longitude === null) ||
      (typeof latitude === "number" && typeof longitude === "number"),
  );
