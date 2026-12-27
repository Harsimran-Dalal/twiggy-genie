import "server-only";
import type { NextRequest } from "next/server";
import { apiFailure, apiJson } from "@/lib/api-response";
import { authenticateBearer, requireSession } from "@/lib/auth/credentials";
import { getAuthOrigin, sessionCookie } from "@/lib/auth/settings";
import { getDatabase } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import { orderInput } from "@/lib/validators/commerce";
import type { CommerceDatabase } from "./catalogue";
import { orderEventStream } from "./order-events";
import { cancelOrder, trackOrder } from "./orders";

async function readActor(request: NextRequest, db: CommerceDatabase) {
  if (request.headers.has("authorization")) {
    const actor = await authenticateBearer(db, request.headers);
    if (!actor)
      throw new ApiError(
        "UNAUTHENTICATED",
        401,
        "A valid Twiggy bearer token is required.",
        { "WWW-Authenticate": "Bearer" },
      );
    return actor;
  }
  return requireSession(
    db,
    request.cookies.get(sessionCookie(getAuthOrigin()).name)?.value,
  );
}

export async function handleOrderRequest(
  request: NextRequest,
  id: string,
  action: "track" | "cancel" | "events",
) {
  try {
    const parsed = orderInput.safeParse({ order_id: id });
    if (!parsed.success)
      throw new ApiError("NOT_FOUND", 404, "Order not found.");

    const db = getDatabase();
    if (action === "cancel") {
      const origin = getAuthOrigin();
      if (request.headers.get("origin") !== origin) {
        throw new ApiError(
          "INVALID_ORIGIN",
          403,
          "This request origin is not allowed.",
        );
      }
      const actor = await requireSession(
        db,
        request.cookies.get(sessionCookie(origin).name)?.value,
      );
      return apiJson(await cancelOrder(db, actor, id));
    }

    const actor = await readActor(request, db);
    const order = await trackOrder(db, actor, id);
    if (action === "track") return apiJson(order);

    const body = orderEventStream(
      order,
      async () => {
        const current = await readActor(request, db);
        if (actor.userId !== current.userId)
          throw new ApiError("UNAUTHENTICATED", 401, "Sign in again.");
        return trackOrder(db, current, id);
      },
      request.signal,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "private, no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return apiFailure(error);
  }
}
