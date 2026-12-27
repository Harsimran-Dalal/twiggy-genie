import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import {
  cartItems,
  carts,
  dishes,
  restaurants,
  userProfiles,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import {
  budgetIssue,
  combineRestrictions,
  withProfile,
  type Restrictions,
} from "@/lib/guardrails/commerce";
import { maximumQuantity, type CartInput } from "@/lib/validators/commerce";
import {
  catalogueRows,
  eligibleForCart,
  getProfile,
  readRestrictions,
  suggestAlternatives,
  type Actor,
  type CatalogueDish,
  type CatalogueRestaurant,
  type CommerceDatabase,
  type DishInfo,
  type Profile,
  type ReadDatabase,
} from "./catalogue";
import { deliveryEstimate, speedFromEnvironment } from "./eta";

type Line = {
  dish: CatalogueDish;
  restaurant: CatalogueRestaurant;
  quantity: number;
};
type Cart = typeof carts.$inferSelect;
type CartState = { cart: Cart | undefined; profile: Profile; lines: Line[] };

const messages = {
  ALLERGEN_CONFLICT: "This cart contains a dish with an excluded allergen.",
  DIET_CONFLICT: "This cart contains a dish that does not match your diet.",
  CITY_MISMATCH: "The restaurant does not serve your profile city.",
  RESTAURANT_CLOSED: "The restaurant is closed.",
  HARD_BUDGET_EXCEEDED: "This would exceed the budget for this cart.",
  DEFAULT_BUDGET_EXCEEDED:
    "This would exceed your default budget. You can review your default on the profile page.",
  INVALID_QUANTITY: "Each item must have between 1 and 50 portions.",
  MIXED_RESTAURANTS: "Choose dishes from one restaurant per cart.",
} as const;

type CartIssue = keyof typeof messages;

export class CartPolicyError extends ApiError {
  constructor(
    code: CartIssue,
    readonly alternatives: DishInfo[] = [],
  ) {
    super(code, 422, messages[code]);
  }
}

export async function loadCart(
  db: ReadDatabase,
  actor: Actor,
  lock = false,
): Promise<CartState> {
  const profile = await getProfile(db, actor, lock);
  const query = db.select().from(carts).where(eq(carts.user_id, actor.userId));
  const [cart] = await (lock ? query.for("update") : query);
  if (!cart) return { profile, cart, lines: [] };
  const quantities = await db
    .select({ id: cartItems.dish_id, quantity: cartItems.quantity })
    .from(cartItems)
    .where(eq(cartItems.cart_id, cart.id));
  if (!quantities.length) return { profile, cart, lines: [] };
  const byId = new Map(quantities.map(({ id, quantity }) => [id, quantity]));
  const catalogue = catalogueRows(db)
    .where(inArray(dishes.id, [...byId.keys()]))
    .orderBy(dishes.id);
  const rows = await (lock
    ? catalogue.for("share", { of: [dishes, restaurants] })
    : catalogue);
  if (rows.length !== quantities.length)
    throw new ApiError("CART_CHANGED", 409, "Refresh the cart and try again.");
  return {
    profile,
    cart,
    lines: rows.map((row) => ({ ...row, quantity: byId.get(row.dish.id)! })),
  };
}

function totalPaise(lines: Line[]) {
  return lines.reduce(
    (total, line) => total + line.dish.price_paise * line.quantity,
    0,
  );
}

function violations(
  lines: Line[],
  profile: Profile,
  restrictions: Restrictions,
) {
  const issues = new Set<CartIssue>();
  if (!lines.length) return [];
  if (new Set(lines.map(({ dish }) => dish.restaurant_id)).size > 1)
    issues.add("MIXED_RESTAURANTS");
  for (const line of lines) {
    if (
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > maximumQuantity
    )
      issues.add("INVALID_QUANTITY");
    const issue = eligibleForCart(line, profile, restrictions);
    if (issue) issues.add(issue);
  }
  const issue = budgetIssue(
    totalPaise(lines),
    profile.budget_paise,
    restrictions,
  );
  if (issue) issues.add(issue);
  return [...issues];
}

export function cartSummary(state: CartState) {
  const { cart, lines, profile } = state;
  const restrictions = withProfile(
    readRestrictions(cart?.restrictions),
    profile,
  );
  const subtotal = totalPaise(lines) / 100;
  const speed = speedFromEnvironment();
  const estimate = lines.length
    ? deliveryEstimate(
        lines[0].restaurant,
        profile,
        Math.max(...lines.map(({ dish }) => dish.prep_minutes)),
        speed,
      )
    : { distance_km: null, eta_minutes: null };
  return {
    currency: "INR" as const,
    restaurant_id: lines[0]?.restaurant.id ?? null,
    version: cart?.version ?? 0,
    items: lines.map((line) => ({
      dish_id: line.dish.id,
      name: line.dish.name,
      quantity: line.quantity,
      unit_price_inr: line.dish.price_paise / 100,
      line_total_inr: (line.dish.price_paise * line.quantity) / 100,
    })),
    subtotal_inr: subtotal,
    fees_inr: 0,
    total_inr: subtotal,
    default_budget_inr: profile.budget_paise / 100,
    hard_budget: restrictions.hardBudget && {
      amount: restrictions.hardBudget.paise / 100,
      comparison: restrictions.hardBudget.comparison,
    },
    issues: violations(lines, profile, restrictions),
    ...estimate,
  };
}

export async function viewCart(db: CommerceDatabase, actor: Actor) {
  // A single SQL statement gives the read path one consistent MVCC snapshot.
  // Cart edits and checkout still use the locked loadCart transaction.
  const rows = await db
    .select({
      profile: userProfiles,
      cart: carts,
      quantity: cartItems.quantity,
      dish: dishes,
      restaurant: restaurants,
    })
    .from(userProfiles)
    .leftJoin(carts, eq(carts.user_id, userProfiles.user_id))
    .leftJoin(cartItems, eq(cartItems.cart_id, carts.id))
    .leftJoin(dishes, eq(dishes.id, cartItems.dish_id))
    .leftJoin(restaurants, eq(restaurants.id, dishes.restaurant_id))
    .where(eq(userProfiles.user_id, actor.userId))
    .orderBy(dishes.id);
  const first = rows[0];
  if (!first)
    throw new ApiError("PROFILE_REQUIRED", 409, "Set up your profile first.");
  const lines = rows.flatMap((row) => {
    if (row.quantity === null) return [];
    if (!row.restaurant || !row.dish)
      throw new ApiError(
        "CART_CHANGED",
        409,
        "Refresh the cart and try again.",
      );
    return [
      { dish: row.dish, restaurant: row.restaurant, quantity: row.quantity },
    ];
  });
  return cartSummary({
    profile: first.profile,
    cart: first.cart ?? undefined,
    lines,
  });
}

async function getLine(db: ReadDatabase, id: string) {
  const [row] = await catalogueRows(db)
    .where(eq(dishes.id, id))
    .for("share", { of: [restaurants, dishes] });
  if (!row) throw new ApiError("DISH_NOT_FOUND", 404, "Dish not found.");
  return row;
}

export async function editCart(
  db: CommerceDatabase,
  actor: Actor,
  input: CartInput,
) {
  const result = await db.transaction(async (tx) => {
    // Cart creation happens under the same owner and transaction as the edit.
    await getProfile(tx, actor, true);
    await tx
      .insert(carts)
      .values({ user_id: actor.userId })
      .onConflictDoNothing({ target: carts.user_id });
    const state = await loadCart(tx, actor, true);
    const { profile, lines } = state;
    const cart = state.cart!;
    const existingRestrictions = readRestrictions(cart.restrictions);
    const stored = combineRestrictions(existingRestrictions, input);
    const restrictions = withProfile(stored, profile);
    const ownedCart = and(
      eq(carts.id, cart.id),
      eq(carts.user_id, actor.userId),
    );
    if (
      stored.diet !== existingRestrictions.diet ||
      stored.excludedAllergens.join() !==
        existingRestrictions.excludedAllergens.join() ||
      stored.hardBudget?.paise !== existingRestrictions.hardBudget?.paise ||
      stored.hardBudget?.comparison !==
        existingRestrictions.hardBudget?.comparison
    ) {
      await tx.update(carts).set({ restrictions: stored }).where(ownedCart);
    }
    const next = new Map(lines.map((line) => [line.dish.id, line]));
    const previous = input.dish_id ? next.get(input.dish_id) : undefined;
    if (["set", "remove", "swap"].includes(input.operation) && !previous) {
      throw new ApiError(
        "CART_ITEM_NOT_FOUND",
        404,
        "This dish is not in your cart.",
      );
    }

    let editedId: string | undefined;
    let checkedQuantity = 1;
    let requiresValidation = false;
    switch (input.operation) {
      case "clear":
        next.clear();
        break;
      case "remove":
        next.delete(input.dish_id!);
        break;
      case "set":
        editedId = previous!.dish.id;
        checkedQuantity = input.quantity!;
        requiresValidation = checkedQuantity >= previous!.quantity;
        next.set(editedId, { ...previous!, quantity: checkedQuantity });
        break;
      case "add":
      case "swap": {
        if (input.operation === "swap") next.delete(input.dish_id!);
        editedId =
          input.operation === "swap"
            ? input.replacement_dish_id!
            : input.dish_id!;
        const existing = next.get(editedId);
        const row = existing ?? (await getLine(tx, editedId));
        checkedQuantity =
          (existing?.quantity ?? 0) + (input.quantity ?? previous!.quantity);
        next.set(editedId, { ...row, quantity: checkedQuantity });
        requiresValidation = true;
        break;
      }
    }
    const nextLines = [...next.values()];
    const [issue] = requiresValidation
      ? violations(nextLines, profile, restrictions)
      : [];
    if (issue) {
      const unaffected = nextLines.filter(({ dish }) => dish.id !== editedId);
      const excluded = new Set(nextLines.map(({ dish }) => dish.id));
      const alternatives =
        issue === "INVALID_QUANTITY" ||
        violations(unaffected, profile, restrictions).length
          ? []
          : await suggestAlternatives(
              tx,
              profile,
              restrictions,
              totalPaise(unaffected),
              checkedQuantity,
              unaffected[0]?.restaurant.id,
              excluded,
            );
      // Keep new safety restrictions while leaving the rejected line change unapplied.
      return new CartPolicyError(issue, alternatives);
    }

    const removed = lines
      .filter(({ dish }) => !next.has(dish.id))
      .map(({ dish }) => dish.id);
    if (removed.length)
      await tx
        .delete(cartItems)
        .where(
          and(
            eq(cartItems.cart_id, cart.id),
            inArray(cartItems.dish_id, removed),
          ),
        );
    const restaurant = nextLines[0]?.restaurant.id ?? null;
    if (restaurant !== cart.restaurant_id) {
      await tx
        .update(carts)
        .set({ restaurant_id: restaurant })
        .where(ownedCart);
    }
    const oldQuantities = new Map(
      lines.map(({ dish, quantity }) => [dish.id, quantity]),
    );
    const writes = nextLines.filter(
      ({ dish, quantity }) => oldQuantities.get(dish.id) !== quantity,
    );
    for (const { dish, quantity } of writes) {
      await tx
        .insert(cartItems)
        .values({
          cart_id: cart.id,
          restaurant_id: dish.restaurant_id,
          dish_id: dish.id,
          quantity,
        })
        .onConflictDoUpdate({
          target: [cartItems.cart_id, cartItems.dish_id],
          set: { quantity },
        });
    }
    return cartSummary(await loadCart(tx, actor));
  });
  if (result instanceof CartPolicyError) throw result;
  return result;
}

export function quoteCart(state: CartState) {
  const { cart, profile, lines } = state;
  if (!cart || !lines.length || !cart.restaurant_id)
    throw new ApiError("EMPTY_CART", 409, "Add an eligible dish first.");
  const restrictions = withProfile(
    readRestrictions(cart.restrictions),
    profile,
  );
  const [issue] = violations(lines, profile, restrictions);
  if (issue) throw new CartPolicyError(issue);
  if (
    profile.latitude === null ||
    profile.longitude === null ||
    !profile.address
  ) {
    throw new ApiError(
      "LOCATION_REQUIRED",
      422,
      "Save a delivery address and coordinates first.",
    );
  }
  const summary = cartSummary(state);
  return {
    cart,
    restaurantId: cart.restaurant_id,
    restaurant: lines[0].restaurant,
    restrictions,
    totalPaise: totalPaise(lines),
    summary,
    snapshot: {
      version: 1 as const,
      city: profile.city,
      address: profile.address,
      latitude: profile.latitude,
      longitude: profile.longitude,
      restaurant_name: lines[0].restaurant.name,
      eta_minutes: summary.eta_minutes!,
      lines: lines.map(({ dish, quantity }) => ({
        dish_id: dish.id,
        name: dish.name,
        quantity,
        unit_price_paise: dish.price_paise,
        line_total_paise: dish.price_paise * quantity,
      })),
    },
  };
}
