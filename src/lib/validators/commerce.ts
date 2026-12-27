import { z } from "zod";
import { allergens, city, diet, rupees } from "./food";

export const restaurantId = z.string().regex(/^R\d{3}$/);
export const dishId = z.string().regex(/^D\d{4}$/);
export const maximumQuantity = 50;
const quantity = z.int().min(1).max(maximumQuantity);
const queryText = z.string().trim().min(1).max(120);
const budget = z.strictObject({
  amount: rupees,
  comparison: z.enum(["under", "at_most"]),
});
const restrictions = {
  diet: diet.optional(),
  excluded_allergens: allergens.optional(),
  budget: budget.optional(),
};

const searchFields = {
  query: queryText.optional(),
  search_mode: z.enum(["all", "dish", "restaurant", "cuisine"]).optional(),
  ...restrictions,
  city: city.optional(),
  quantity: quantity.optional(),
  cuisine: queryText.optional(),
  restaurant_name: queryText.optional(),
  dish_name: queryText.optional(),
  dish_id: dishId.optional(),
  vegetarian: z.boolean().optional(),
  jain_friendly: z.boolean().optional(),
  spice_level: z.int().min(0).max(5).optional(),
  max_spice_level: z.int().min(0).max(5).optional(),
  min_spice_level: z.int().min(0).max(5).optional(),
  max_price: rupees.optional(),
  price_comparison: z.enum(["under", "at_most"]).optional(),
  min_rating: z.number().min(0).max(5).optional(),
  max_delivery_eta: z.int().min(0).max(1440).optional(),
  availability: z.enum(["open", "closed", "any"]).optional(),
  limit: z.int().min(1).max(50).optional(),
  offset: z.int().min(0).max(3000).optional(),
};

export const searchInput = z.strictObject(searchFields);
export const menuInput = z.strictObject({
  ...searchFields,
  restaurant_id: restaurantId,
});
export const restaurantInput = z.strictObject({ restaurant_id: restaurantId });
export const noInput = z.strictObject({});
export const cartInput = z
  .strictObject({
    ...restrictions,
    operation: z.enum(["add", "set", "remove", "swap", "clear"]).default("add"),
    dish_id: dishId.optional(),
    replacement_dish_id: dishId.optional(),
    quantity: quantity.optional(),
  })
  .superRefine((input, ctx) => {
    const mandatoryDish = input.operation !== "clear";
    const requiresQuantity =
      input.operation === "add" || input.operation === "set";
    const allowsQuantity = requiresQuantity || input.operation === "swap";
    const isSwap = input.operation === "swap";
    if (mandatoryDish !== (input.dish_id !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["dish_id"],
        message: "Provide a dish ID for item edits.",
      });
    }
    if (
      (requiresQuantity && input.quantity === undefined) ||
      (!allowsQuantity && input.quantity !== undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Invalid quantity for this operation.",
      });
    }
    if (
      isSwap !== (input.replacement_dish_id !== undefined) ||
      (isSwap && input.replacement_dish_id === input.dish_id)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["replacement_dish_id"],
        message: "A swap requires a different replacement dish.",
      });
    }
  });

const opaqueId = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const placeInput = z.strictObject({
  confirmation_id: opaqueId,
  second_confirmation_id: opaqueId.optional(),
});
export const orderInput = z.strictObject({ order_id: z.uuid() });

export type SearchInput = z.output<typeof searchInput>;
export type CartInput = z.output<typeof cartInput>;
export type PlaceInput = z.output<typeof placeInput>;
export type RequestedRestrictions = Pick<
  SearchInput,
  "diet" | "excluded_allergens" | "budget"
>;
