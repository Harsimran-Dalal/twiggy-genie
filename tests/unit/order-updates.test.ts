import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { watchOrder, type OrderView } from "@/components/orders/order-updates";

class TestEventSource extends EventTarget {
  static open: TestEventSource[] = [];
  onerror?: () => void;
  closed = false;

  constructor(readonly url: string) {
    super();
    TestEventSource.open.push(this);
  }

  close() {
    this.closed = true;
  }
}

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

beforeEach(() => {
  TestEventSource.open = [];
  vi.useFakeTimers();
  vi.stubGlobal("EventSource", TestEventSource);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("reconnects at the server boundary and falls back to polling on failure", async () => {
  const final = {
    ...order,
    status: "DELIVERED",
    updated_at: "2026-12-25T12:03:00.000Z",
  };
  const fetchStatus = vi.fn(async () => Response.json(final));
  vi.stubGlobal("fetch", fetchStatus);
  const update = vi.fn();
  const connection = vi.fn();
  const dispose = watchOrder(order, {
    update,
    connection,
    unavailable: vi.fn(),
  });
  const [first] = TestEventSource.open;
  first.dispatchEvent(new Event("reconnect"));
  expect(first.closed).toBe(true);
  await vi.advanceTimersByTimeAsync(750);
  expect(TestEventSource.open).toHaveLength(2);
  const second = TestEventSource.open[1];
  second.onerror?.();
  expect(second.closed).toBe(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(connection).toHaveBeenCalledWith("polling");
  expect(fetchStatus).toHaveBeenCalledWith(
    `/api/orders/${order.order_id}`,
    expect.objectContaining({ cache: "no-store" }),
  );
  expect(update).toHaveBeenCalledWith(final);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(fetchStatus).toHaveBeenCalledTimes(1);
  dispose();
});
