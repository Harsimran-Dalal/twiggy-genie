"use client";
import { useEffect, useState } from "react";
import type { Order } from "@/types/genie";
import { terminalOrder, watchOrder } from "@/components/orders/order-updates";
import { orderLabels, orderStages, inr } from "@/lib/commerce/presentation";
import { restaurantDisplayName } from "@/lib/catalogue/restaurant-branding";
import Link from "next/link";

const time = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
});
export function LiveChatOrder({ initial }: { initial: Order }) {
  const [observed, setObserved] = useState(initial);
  const [mode, setMode] = useState<"live" | "polling" | "connecting">(
    "connecting",
  );
  const [unavailable, setUnavailable] = useState(false);
  useEffect(
    () =>
      watchOrder(initial, {
        update: setObserved,
        connection: setMode,
        unavailable: () => setUnavailable(true),
      }),
    [initial],
  );
  if (unavailable)
    return (
      <p role="status">
        Live order access ended. Open your orders to check your session.
      </p>
    );
  const order = initial.updated_at >= observed.updated_at ? initial : observed;
  const stage = orderStages.findIndex((s) => s === order.status);
  const eta = new Date(
    Date.parse(order.placed_at) + Math.max(3, order.eta_minutes ?? 0) * 60_000,
  );
  return (
    <div className="min-w-0 flex-1 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm font-semibold">
          {restaurantDisplayName(order.restaurant_id, order.restaurant_name)} ·{" "}
          {orderLabels[order.status].toUpperCase()} ·{" "}
          {inr.format(order.total_inr)}
        </p>
        <Link href={"/orders/" + order.order_id} className="ask">
          Track order
        </Link>
      </div>
      {stage >= 0 && (
        <ol
          aria-label="Order progress"
          className="grid grid-cols-2 gap-2 rounded-xl bg-background p-2 text-xs sm:grid-cols-5"
        >
          {orderStages.map((status, index) => (
            <li
              key={status}
              aria-current={stage === index ? "step" : undefined}
              className={
                stage === index
                  ? "rounded-lg bg-accent p-2 font-bold text-primary"
                  : "p-2 text-muted-foreground"
              }
            >
              <span aria-hidden>
                {index < stage ? "✓ " : stage === index ? "● " : "○ "}
              </span>
              {orderLabels[status]}
            </li>
          ))}
        </ol>
      )}
      {!terminalOrder(order) && (
        <p className="text-xs text-muted-foreground">
          {mode === "live"
            ? "Live updates"
            : mode === "polling"
              ? "Checking for updates"
              : "Connecting to updates"}
          {order.eta_minutes !== null && (
            <>
              {" "}
              · Estimated arrival{" "}
              <time dateTime={eta.toISOString()}>{time.format(eta)} IST</time>
            </>
          )}
        </p>
      )}
    </div>
  );
}
