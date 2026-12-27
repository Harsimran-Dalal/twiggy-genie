import "server-only";
import type { CallToolResult, Tool } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { ApiError } from "@/lib/errors";
import type {
  Actor,
  CommerceDatabase,
  DishInfo,
} from "@/lib/commerce/catalogue";
import { getMenu, searchRestaurants } from "@/lib/commerce/catalogue";
import { CartPolicyError, editCart, viewCart } from "@/lib/commerce/cart";
import {
  cancelOrder,
  placeOrder,
  previewOrder,
  trackOrder,
} from "@/lib/commerce/orders";
import {
  cartOutput,
  commerceErrorOutput,
  menuOutput,
  orderOutput,
  placeOutput,
  previewOutput,
  restaurantSearchOutput,
} from "@/lib/commerce/output";
import {
  cartInput,
  menuInput,
  noInput,
  orderInput,
  placeInput,
  searchInput,
} from "@/lib/validators/commerce";
import { log } from "@/lib/logger";

function objectSchema(
  schema: z.ZodType,
  io: "input" | "output",
): Tool["inputSchema"] {
  const converted = z.toJSONSchema(schema, { io });
  const properties =
    converted.properties &&
    Object.fromEntries(
      Object.entries(converted.properties).map(([key, value]) => [
        key,
        typeof value === "boolean" ? (value ? {} : { not: {} }) : value,
      ]),
    );
  return { ...converted, type: "object", properties };
}

function definition<
  I extends z.ZodType,
  O extends z.ZodType<Record<string, unknown>>,
>(
  name: string,
  description: string,
  input: I,
  output: O,
  run: (args: z.output<I>) => Promise<z.output<O>>,
  describe: (data: z.output<O>) => string,
) {
  const tool: Tool = {
    name,
    description,
    inputSchema: objectSchema(input, "input"),
    outputSchema: objectSchema(
      z.union([output, commerceErrorOutput]),
      "output",
    ),
  };
  return {
    tool,
    async call(args: unknown): Promise<CallToolResult> {
      const parsed = input.safeParse(args ?? {});
      if (!parsed.success)
        return fail("INVALID_INPUT", "Check the tool arguments.");
      try {
        const data = output.parse(await run(parsed.data));
        return {
          structuredContent: data,
          content: [{ type: "text", text: describe(data) }],
        };
      } catch (error) {
        if (error instanceof ApiError) {
          return fail(
            error.code,
            error.message,
            error instanceof CartPolicyError ? error.alternatives : undefined,
          );
        }
        log("error", "mcp.tool_failed", { tool: name });
        return fail(
          "INTERNAL_ERROR",
          "The tool could not complete the request.",
        );
      }
    },
  };
}

function fail(
  code: string,
  message: string,
  alternatives?: readonly DishInfo[],
): CallToolResult {
  const result = {
    error: { code, message },
    ...(alternatives?.length ? { currency: "INR", alternatives } : {}),
  };
  return {
    isError: true,
    structuredContent: result,
    content: [
      {
        type: "text",
        text: [
          `${code}: ${message}`,
          ...(alternatives?.length
            ? ["Eligible alternatives", ...alternatives.map(dishLine)]
            : []),
        ].join("\n"),
      },
    ],
  };
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  currencyDisplay: "code",
});

function dishLine(
  dish: Pick<DishInfo, "name" | "dish_id" | "price_inr" | "eta_minutes">,
) {
  const eta = dish.eta_minutes === null ? "" : ` · ${dish.eta_minutes} min ETA`;
  return `${dish.name} (${dish.dish_id}) · ${inr.format(dish.price_inr)}${eta}`;
}

function cartLines(cart: z.output<typeof cartOutput>) {
  return [
    ...(cart.items.length
      ? cart.items.map(
          (item) =>
            `${item.quantity} × ${item.name} (${item.dish_id}) · ${inr.format(item.unit_price_inr)} each`,
        )
      : ["Your cart is empty."]),
    `Total ${inr.format(cart.total_inr)}`,
    ...(cart.eta_minutes === null
      ? []
      : [`Estimated delivery in ${cart.eta_minutes} min.`]),
    ...(cart.issues.length
      ? [`Cart needs attention: ${cart.issues.join(", ")}.`]
      : []),
  ];
}

function orderSummary(order: z.output<typeof orderOutput>) {
  return `Order ${order.order_id} from ${order.restaurant_name} is ${order.status.toLowerCase().replaceAll("_", " ")}. Total ${inr.format(order.total_inr)}.`;
}

export function commerceTools(db: CommerceDatabase, actor: Actor) {
  return [
    definition(
      "search_restaurants",
      "Search the delivery city's catalogue by restaurant, dish, cuisine, price, diet, allergens or ETA. Each returned dish satisfies all active filters.",
      searchInput,
      restaurantSearchOutput,
      (args) => searchRestaurants(db, actor, args),
      ({ restaurants, total }) =>
        [
          `${total} matching restaurants.`,
          ...restaurants.map(
            (item) =>
              `${item.name} (${item.restaurant_id}) · ${item.cuisine} · ${item.matching_dishes.length} matching dishes`,
          ),
        ].join("\n"),
    ),
    definition(
      "get_menu",
      "Retrieve a restaurant's eligible menu by original restaurant ID.",
      menuInput,
      menuOutput,
      ({ restaurant_id, ...filters }) =>
        getMenu(db, actor, restaurant_id, filters),
      ({ restaurant, dishes, total }) =>
        [
          `${restaurant.name} (${restaurant.restaurant_id}) · ${total} eligible dishes`,
          ...dishes.map(dishLine),
        ].join("\n"),
    ),
    definition(
      "add_to_cart",
      "Add a dish using dish_id and quantity. Use operation set to change quantity, remove to delete a line, swap with replacement_dish_id, or clear to empty the cart.",
      cartInput,
      cartOutput,
      (args) => editCart(db, actor, args),
      (cart) => cartLines(cart).join("\n"),
    ),
    definition(
      "view_cart",
      "Read the authenticated user's current cart, prices and eligibility.",
      noInput,
      cartOutput,
      () => viewCart(db, actor),
      (cart) => cartLines(cart).join("\n"),
    ),
    definition(
      "preview_order",
      "Get a current order preview for the person to review. This does not place an order.",
      noInput,
      previewOutput,
      () => previewOrder(db, actor),
      (preview) =>
        [
          `Preview for ${preview.restaurant.name}`,
          ...cartLines(preview),
          preview.masked_address,
          "Dietary and allergen checks passed.",
          ...preview.budget_warnings,
          ...preview.warnings,
          "Ask the person to approve this preview before placing the order.",
        ].join("\n"),
    ),
    definition(
      "place_order",
      "Use the preview confirmation only after explicit human approval. A high total needs another distinct human approval and the returned second confirmation ID.",
      placeInput,
      placeOutput,
      (args) => placeOrder(db, actor, args),
      (result) =>
        result.status === "SECOND_CONFIRMATION_REQUIRED"
          ? `Total ${inr.format(result.total_inr)}. Ask for a separate second approval before placing this order.`
          : orderSummary(result),
    ),
    definition(
      "track_order",
      "Read the authenticated user's simulated order status.",
      orderInput,
      orderOutput,
      ({ order_id }) => trackOrder(db, actor, order_id),
      orderSummary,
    ),
    definition(
      "cancel_order",
      "Cancel an owned simulated order before preparation begins.",
      orderInput,
      orderOutput,
      ({ order_id }) => cancelOrder(db, actor, order_id),
      orderSummary,
    ),
  ];
}
