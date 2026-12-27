import { describe, expect, it, vi } from "vitest";
import { orderEventStream } from "@/lib/commerce/order-events";
import { ApiError } from "@/lib/errors";
import type { OrderView } from "@/components/orders/order-updates";

vi.mock("server-only", () => ({}));

const order: OrderView = {
  order_id: "1cd54dc2-e949-4ffe-a16b-8cfdb1813adb",
  restaurant_id: "R001",
  status: "PLACED",
  restaurant_name: "Restaurant",
  currency: "INR",
  total_inr: 50,
  placed_at: "2026-12-25T12:00:00.000Z",
  updated_at: "2026-12-25T12:00:00.000Z",
  eta_minutes: 3,
  items: [],
};

describe("bounded order status stream", () => {
  it("emits a saved snapshot immediately and ends with a reconnect event at its deadline", async () => {
    const refresh = vi.fn(async () => order);
    const text = await new Response(
      orderEventStream(order, refresh, new AbortController().signal, {
        windowMs: 12,
        pollMs: 1000,
      }),
    ).text();
    expect(text).toContain("event: status");
    expect(text).toContain("event: reconnect");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("ends on terminal status and stops refreshing when the request disconnects", async () => {
    const terminalRefresh = vi.fn(async (): Promise<OrderView> => ({
      ...order,
      status: "DELIVERED",
    }));
    const frames = await new Response(
      orderEventStream(order, terminalRefresh, new AbortController().signal, {
        windowMs: 1000,
        pollMs: 1,
      }),
    ).text();
    expect(frames).toContain("DELIVERED");
    expect(frames).not.toContain("event: reconnect");
    expect(terminalRefresh).toHaveBeenCalledTimes(1);

    const abort = new AbortController();
    const refresh = vi.fn(async () => order);
    const reader = orderEventStream(order, refresh, abort.signal, {
      windowMs: 1000,
      pollMs: 100,
    }).getReader();
    await reader.read();
    abort.abort();
    expect((await reader.read()).done).toBe(true);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("ends the stream if the credential or order stops being accessible", async () => {
    const refresh = vi.fn(async (): Promise<OrderView> => {
      throw new ApiError("UNAUTHENTICATED", 401, "Expired.");
    });
    const text = await new Response(
      orderEventStream(order, refresh, new AbortController().signal, {
        windowMs: 1000,
        pollMs: 1,
      }),
    ).text();
    expect(text).toContain("event: access-ended");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
