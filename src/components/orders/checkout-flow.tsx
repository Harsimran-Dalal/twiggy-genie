"use client";
import { FoodImage } from "@/components/food/FoodImage";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { announceCart } from "@/hooks/use-cart";
import {
  placeOutput,
  previewOutput,
  type cartOutput,
} from "@/lib/commerce/output";

type Cart = z.output<typeof cartOutput>;
type Preview = z.output<typeof previewOutput>;
type Place = z.output<typeof placeOutput>;
type Challenge = Extract<Place, { status: "SECOND_CONFIRMATION_REQUIRED" }>;
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

async function checkoutCall(
  operation: "preview" | "place",
  data?: Record<string, string>,
) {
  const response = await fetch(`/api/commerce/checkout/${operation}`, {
    method: "POST",
    ...(data && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  });
  const payload = await response.json();
  if (!response.ok)
    throw new Error(
      typeof payload?.error?.message === "string"
        ? payload.error.message
        : "Checkout is temporarily unavailable.",
    );
  return payload;
}

export function CheckoutFlow({ cart }: { cart: Cart }) {
  const router = useRouter();
  const inFlight = useRef(false);
  const [preview, setPreview] = useState<Preview>();
  const [challenge, setChallenge] = useState<Challenge>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const shown = preview ?? cart;

  async function review() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    setPreview(undefined);
    setChallenge(undefined);
    try {
      setPreview(previewOutput.parse(await checkoutCall("preview")));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The preview could not be loaded.",
      );
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  async function confirm() {
    if (!preview || inFlight.current) return;
    if (Date.parse(challenge?.expires_at ?? preview.expires_at) <= Date.now()) {
      setPreview(undefined);
      setChallenge(undefined);
      setError("This approval expired. Review a new preview to continue.");
      return;
    }
    inFlight.current = true;
    setPending(true);
    setError("");
    let placed = false;
    try {
      const result = placeOutput.parse(
        await checkoutCall("place", {
          confirmation_id: preview.confirmation_id,
          ...(challenge && {
            second_confirmation_id: challenge.second_confirmation_id,
          }),
        }),
      );
      if (result.status === "SECOND_CONFIRMATION_REQUIRED") {
        setChallenge(result);
      } else {
        placed = true;
        announceCart();
        try {
          sessionStorage.setItem("celebrate", result.order_id);
        } catch {}
        router.replace(`/orders/${result.order_id}`);
      }
    } catch (cause) {
      setPreview(undefined);
      setChallenge(undefined);
      setError(
        cause instanceof Error
          ? cause.message
          : "The order could not be confirmed.",
      );
    } finally {
      if (!placed) {
        inFlight.current = false;
        setPending(false);
      }
    }
  }

  if (!cart.items.length)
    return <p className="text-muted-foreground">Your cart is empty.</p>;

  return (
    <div className="grid gap-5">
      {preview && (
        <div>
          <h2 className="font-serif text-2xl">
            {preview.restaurant.display_name ?? preview.restaurant.name}
          </h2>
          <p className="text-sm text-muted-foreground">
            {preview.masked_address} · {preview.eta_minutes} min estimated
          </p>
        </div>
      )}
      <ul className="divide-y divide-border border-y border-border">
        {shown.items.map((item) => (
          <li key={item.dish_id} className="flex justify-between gap-4 py-3">
            <span className="relative size-14 shrink-0 overflow-hidden rounded-xl">
              <FoodImage name={item.name} sizes="56px" />
            </span>
            <span className="mr-auto">
              {item.quantity} × {item.name}{" "}
              <span className="block text-sm text-muted-foreground">
                {inr.format(item.unit_price_inr)} each
              </span>
            </span>
            <span className="shrink-0">{inr.format(item.line_total_inr)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-4 font-semibold">
        <span>Total</span>
        <span>{inr.format(shown.total_inr)}</span>
      </p>
      {preview && (
        <p className="text-sm text-muted-foreground">
          Diet and allergen checks passed against the catalogue and your
          profile.
        </p>
      )}
      {[...(preview?.budget_warnings ?? []), ...(preview?.warnings ?? [])].map(
        (warning) => (
          <p className="rounded-lg bg-background p-3 text-sm" key={warning}>
            {warning}
          </p>
        ),
      )}
      {challenge && (
        <p role="status" className="font-semibold">
          Confirm the {inr.format(challenge.total_inr)} order a second time to
          place it.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {preview && (
          <Button onClick={confirm} disabled={pending}>
            {pending
              ? "Checking…"
              : challenge
                ? "Confirm again and place order"
                : preview.second_confirmation_required
                  ? "Confirm order details"
                  : "Place order"}
          </Button>
        )}
        <Button
          onClick={review}
          variant={preview ? "outline" : "default"}
          disabled={pending}
        >
          {preview ? "Refresh preview" : pending ? "Loading…" : "Review order"}
        </Button>
      </div>
    </div>
  );
}
