import { z } from "zod";

const currency = z.literal("INR");
const amount = z.number().nonnegative();
const orderStatus = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
const estimate = {
  distance_km: amount.nullable(),
  eta_minutes: z.int().nonnegative().nullable(),
};
const page = {
  total: z.int().nonnegative(),
  offset: z.int().nonnegative(),
  limit: z.int().positive(),
};

const dish = z.strictObject({
  dish_id: z.string(),
  restaurant_id: z.string(),
  name: z.string(),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.int(),
  allergens: z.array(z.string()),
  price_inr: amount,
  prep_minutes: z.int(),
  rating: z.number(),
  ...estimate,
});
export const commerceErrorOutput = z.strictObject({
  error: z.strictObject({ code: z.string(), message: z.string() }),
  currency: currency.optional(),
  alternatives: z.array(dish).optional(),
});
const restaurant = z.strictObject({
  original_name: z.string().optional(),
  display_name: z.string().optional(),
  restaurant_id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.int(),
});
export const restaurantSearchOutput = z.strictObject({
  currency,
  ...page,
  minimum_over_default_total_inr: amount.optional(),
  restaurants: z.array(
    restaurant.extend({
      matching_dishes: z.array(dish),
      matching_dish_count: z.int().nonnegative().optional(),
      eligible_dish_count: z.int().nonnegative().optional(),
      minimum_matching_price: amount.nullable().optional(),
      minimum_matching_eta: z.int().nonnegative().nullable().optional(),
      representative_dish: dish.nullable().optional(),
      representative_image: z.string().optional(),
      match_reason: z
        .enum(["dish", "cuisine", "restaurant", "all", "combined"])
        .optional(),
    }),
  ),
});
export const menuOutput = z.strictObject({
  currency,
  ...page,
  restaurant,
  dishes: z.array(dish),
});

const line = z.strictObject({
  dish_id: z.string(),
  name: z.string(),
  quantity: z.int().positive(),
  unit_price_inr: amount,
  line_total_inr: amount,
});
export const cartOutput = z.strictObject({
  currency,
  restaurant_id: z.string().nullable(),
  version: z.int().nonnegative(),
  items: z.array(line),
  subtotal_inr: amount,
  fees_inr: amount,
  total_inr: amount,
  default_budget_inr: amount,
  hard_budget: z
    .strictObject({ amount, comparison: z.enum(["under", "at_most"]) })
    .nullable(),
  issues: z.array(z.string()),
  ...estimate,
});
export const previewOutput = cartOutput.extend({
  restaurant,
  dietary_validation: z.strictObject({
    status: z.literal("passed"),
    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  }),
  allergen_validation: z.strictObject({
    status: z.literal("passed"),
    excluded_allergens: z.array(z.string()),
  }),
  budget_warnings: z.array(z.string()),
  confirmation_id: z.string(),
  expires_at: z.iso.datetime(),
  masked_address: z.string(),
  second_confirmation_required: z.boolean(),
  warnings: z.array(z.string()),
});
export const orderOutput = z.strictObject({
  currency,
  order_id: z.uuid(),
  restaurant_id: z.string(),
  status: orderStatus,
  restaurant_name: z.string(),
  total_inr: amount,
  placed_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  eta_minutes: z.int().positive(),
  items: z.array(line),
});
const challenge = z.strictObject({
  currency,
  status: z.literal("SECOND_CONFIRMATION_REQUIRED"),
  second_confirmation_id: z.string(),
  expires_at: z.iso.datetime(),
  total_inr: amount,
});
export const placeOutput = z.union([
  orderOutput.extend({ status: z.literal("PLACED") }),
  challenge,
]);
