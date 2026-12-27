import "server-only";
import type { NextRequest } from "next/server";
import { apiFailure, apiJson } from "@/lib/api-response";
import { requireSession } from "@/lib/auth/credentials";
import { getAuthOrigin, sessionCookie } from "@/lib/auth/settings";
import { getDatabase } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { readJson } from "@/lib/request-json";
import {
  cartInput,
  menuInput,
  placeInput,
  restaurantId,
  searchInput,
} from "@/lib/validators/commerce";
import { CartPolicyError, editCart, viewCart } from "./cart";
import {
  getMenu,
  restaurantDetails,
  searchDishes,
  searchRestaurants,
} from "./catalogue";
import { placeOrder, previewOrder } from "./orders";

export async function handleCommerceRequest(
  request: NextRequest,
  resource: string[],
) {
  try {
    const origin = getAuthOrigin();
    if (request.method !== "GET" && request.headers.get("origin") !== origin) {
      throw new ApiError(
        "INVALID_ORIGIN",
        403,
        "This request origin is not allowed.",
      );
    }
    const db = getDatabase();
    const actor = await requireSession(
      db,
      request.cookies.get(sessionCookie(origin).name)?.value,
    );
    switch (`${request.method} ${resource.join("/")}`) {
      case "POST restaurants/search":
        return apiJson(
          await searchRestaurants(
            db,
            actor,
            await readJson(request, searchInput),
          ),
        );
      case "POST dishes/search":
        return apiJson(
          await searchDishes(db, actor, await readJson(request, searchInput)),
        );
      case "POST menu": {
        const { restaurant_id, ...filters } = await readJson(
          request,
          menuInput,
        );
        return apiJson(await getMenu(db, actor, restaurant_id, filters));
      }
      case "GET cart":
        return apiJson(await viewCart(db, actor));
      case "PATCH cart":
        return apiJson(
          await editCart(db, actor, await readJson(request, cartInput)),
        );
      case "DELETE cart":
        return apiJson(await editCart(db, actor, { operation: "clear" }));
      case "POST checkout/preview":
        return apiJson(await previewOrder(db, actor));
      case "POST checkout/place":
        return apiJson(
          await placeOrder(db, actor, await readJson(request, placeInput)),
        );
    }
    if (
      request.method === "GET" &&
      resource[0] === "restaurants" &&
      (resource.length === 2 ||
        (resource.length === 3 && resource[2] === "menu"))
    ) {
      const id = restaurantId.safeParse(resource[1]);
      if (!id.success)
        throw new ApiError("INVALID_INPUT", 400, "Invalid restaurant ID.");
      return apiJson(
        resource.length === 2
          ? await restaurantDetails(db, actor, id.data)
          : await getMenu(db, actor, id.data, {}),
      );
    }
    throw new ApiError("NOT_FOUND", 404, "Commerce route not found.");
  } catch (error) {
    if (error instanceof CartPolicyError) {
      return apiJson(
        {
          error: { code: error.code, message: error.message },
          currency: "INR",
          alternatives: error.alternatives,
        },
        { status: error.status },
      );
    }
    return apiFailure(error);
  }
}
