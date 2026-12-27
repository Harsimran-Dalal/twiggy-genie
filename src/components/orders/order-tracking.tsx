"use client";
import { restaurantDisplayName } from "@/lib/catalogue/restaurant-branding";
import { FoodImage } from "@/components/food/FoodImage";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { orderOutput } from "@/lib/commerce/output";
import {
  Check,
  ChefHat,
  ClipboardCheck,
  CookingPot,
  House,
  Truck,
} from "lucide-react";
import { GenieMascot } from "@/components/genie/mascot";
import { inr, orderLabels, orderStages } from "@/lib/commerce/presentation";
import { terminalOrder, watchOrder, type OrderView } from "./order-updates";

const stageIcons = [ClipboardCheck, ChefHat, CookingPot, Truck, House];

export function OrderTracking({ initial }: { initial: OrderView }) {
  const [party, setParty] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (sessionStorage.getItem("celebrate") === initial.order_id) {
        sessionStorage.removeItem("celebrate");
        setParty(true);
      }
    });
    const timer = setTimeout(() => setParty(false), 3200);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [initial.order_id]);
  const [order, setOrder] = useState(initial);
  const [mode, setMode] = useState<"live" | "polling" | "connecting">(
    "connecting",
  );
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const currentStage = orderStages.findIndex((stage) => stage === order.status);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => {
    const dispose = watchOrder(initial, {
      update: setOrder,
      connection: setMode,
      unavailable: () =>
        setError(
          "This order can no longer be accessed. Sign in again to check it.",
        ),
    });
    stop.current = dispose;
    return dispose;
  }, [initial]);

  async function cancel() {
    setCancelling(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${order.order_id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          typeof data?.error?.message === "string"
            ? data.error.message
            : "Cancellation failed.",
        );
      const updated = orderOutput.parse(data);
      stop.current?.();
      setOrder(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cancellation failed.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {party && (
          <GenieMascot size="small" interactive={false} state="celebrating" />
        )}
        <h2 className="font-serif text-2xl">
          {restaurantDisplayName(order.restaurant_id, order.restaurant_name)}
        </h2>
        <p
          className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          role="status"
        >
          {orderLabels[order.status]}
        </p>
      </div>
      {!terminalOrder(order) && (
        <p className="text-sm text-muted-foreground">
          {mode === "live"
            ? "Live updates"
            : mode === "polling"
              ? "Checking for updates"
              : "Connecting to live updates"}
        </p>
      )}
      {order.status !== "CANCELLED" && (
        <ol
          aria-label="Order progress"
          className="grid gap-2 rounded-2xl bg-background p-3 sm:grid-cols-5"
        >
          {orderStages.map((stage, index) => {
            const Icon = index < currentStage ? Check : stageIcons[index];
            return (
              <li
                key={stage}
                aria-current={index === currentStage ? "step" : undefined}
                className={`flex items-center gap-2 rounded-xl p-2 text-xs font-semibold sm:flex-col sm:text-center ${index === currentStage ? "bg-accent text-accent-foreground" : index < currentStage ? "text-[#176348]" : "text-muted-foreground"}`}
              >
                <Icon size={18} aria-hidden />
                <span>{orderLabels[stage]}</span>
              </li>
            );
          })}
        </ol>
      )}
      <ul className="divide-y divide-border border-y border-border">
        {order.items.map((item) => (
          <li
            key={item.dish_id}
            className="flex items-start justify-between gap-3 py-3"
          >
            <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
              <FoodImage name={item.name} sizes="56px" />
            </span>
            <span className="mr-auto self-center">
              {item.quantity} × {item.name}
            </span>
            <span className="shrink-0">{inr.format(item.line_total_inr)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-4 font-semibold">
        <span>Total</span>
        <span>{inr.format(order.total_inr)}</span>
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {(order.status === "PLACED" || order.status === "ACCEPTED") && (
        <Button
          variant="outline"
          className="justify-self-start"
          disabled={cancelling}
          onClick={cancel}
        >
          {cancelling ? "Cancelling…" : "Cancel order"}
        </Button>
      )}
    </div>
  );
}
