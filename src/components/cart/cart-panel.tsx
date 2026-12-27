"use client";

import { FoodImage } from "@/components/food/FoodImage";
import { Ask } from "@/components/food/cards";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Clock3,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { inr } from "@/lib/commerce/presentation";
import type { CartInput } from "@/lib/validators/commerce";
import type { Cart } from "@/types/genie";

export function CartPanel({
  cart,
  edit,
  working,
  problem,
  checkout,
}: {
  cart: Cart;
  edit: (input: CartInput) => Promise<void>;
  working: boolean;
  problem?: string;
  checkout?: () => void;
}) {
  const reduce = useReducedMotion();
  const id = cart.restaurant_id;
  const [restaurant, setRestaurant] = useState<{ id: string; name: string }>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void fetch(`/api/commerce/restaurants/${id}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data: { name?: string; display_name?: string } =
          await response.json();
        if (data.name)
          setRestaurant({ id, name: data.display_name ?? data.name });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [id]);
  const budget = Math.min(
    cart.default_budget_inr,
    cart.hard_budget?.amount ?? Infinity,
  );
  const budgetLabel =
    cart.hard_budget && cart.hard_budget.amount <= cart.default_budget_inr
      ? cart.hard_budget.comparison === "under"
        ? "Budget, strictly under"
        : "Budget, at most"
      : "Saved budget";
  return (
    <section
      aria-label="Cart"
      className="rounded-[1.5rem] border border-border bg-card p-5 shadow-[0_5px_20px_#382b1408]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl tracking-tight">Your cart</h2>
          {id && (
            <Link
              href={`/restaurants/${id}`}
              className="mt-1 block break-words text-sm font-semibold text-primary hover:underline"
            >
              {restaurant?.id === id ? restaurant.name : "View restaurant"}
            </Link>
          )}
        </div>
        <span
          data-bag
          className="grid size-10 place-content-center rounded-xl bg-accent text-primary"
        >
          <ShoppingBag size={19} aria-hidden />
        </span>
      </div>
      {!cart.items.length ? (
        <div className="mt-5 rounded-2xl border border-dashed border-border bg-background px-4 py-7 text-center">
          <svg viewBox="0 0 146 122" className="mx-auto mb-4 w-32" aria-hidden>
            <ellipse cx="73" cy="110" rx="51" ry="7" fill="#f9d9c4" />
            <path d="M29 35h83l9 71-47 6-53-6z" fill="#ffb06e" />
            <path d="M29 35h62l5 74-75-3" fill="#ff762f" />
            <path
              d="M43 43Q58 -15 75 43M47 79Q58 93 71 79"
              fill="none"
              stroke="#66321d"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx="42" cy="70" r="4" />
            <circle cx="77" cy="70" r="4" />
            <path
              fill="#ffaa00"
              d="M119 3l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"
            />
          </svg>
          <p className="sr-only">Your cart is empty.</p>
          <p className="font-bold">
            Your cart is waiting for something delicious.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a dish from chat or explore a menu.
          </p>
          <Link
            href="/discover"
            className="mt-3 inline-flex min-h-10 items-center font-semibold text-primary hover:underline"
          >
            Explore food
          </Link>
          <div>
            <Ask message="Recommend a meal that fits my preferences">
              Ask Genie for a pick
            </Ask>
          </div>
        </div>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-border">
            <AnimatePresence initial={false}>
              {cart.items.map((item) => (
                <motion.li
                  layout={!reduce}
                  exit={reduce ? {} : { opacity: 0, x: 15 }}
                  key={item.dish_id}
                  className="py-3"
                >
                  <div className="relative mb-2 h-16 overflow-hidden rounded-xl">
                    <FoodImage name={item.name} />
                  </div>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold">{item.name}</span>
                    <span className="shrink-0">
                      {inr.format(item.line_total_inr)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {inr.format(item.unit_price_inr)} each
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={
                          item.quantity === 1
                            ? `Remove ${item.name}`
                            : `Decrease quantity of ${item.name}`
                        }
                        disabled={working}
                        onClick={() =>
                          void edit(
                            item.quantity === 1
                              ? { operation: "remove", dish_id: item.dish_id }
                              : {
                                  operation: "set",
                                  dish_id: item.dish_id,
                                  quantity: item.quantity - 1,
                                },
                          )
                        }
                        className="grid size-10 place-content-center rounded-full border border-border hover:bg-muted disabled:opacity-45"
                      >
                        {item.quantity === 1 ? (
                          <Trash2 size={15} aria-hidden />
                        ) : (
                          <Minus size={16} aria-hidden />
                        )}
                      </button>
                      <span
                        key={item.quantity}
                        className="pop min-w-5 text-center text-sm tabular-nums"
                      >
                        <span className="sr-only">Quantity </span>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        disabled={working || item.quantity >= 50}
                        onClick={() =>
                          void edit({
                            operation: "set",
                            dish_id: item.dish_id,
                            quantity: item.quantity + 1,
                          })
                        }
                        className="grid size-10 place-content-center rounded-full border border-border text-primary hover:bg-accent disabled:opacity-45"
                      >
                        <Plus size={17} aria-hidden />
                      </button>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <dl className="mt-2 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{inr.format(cart.subtotal_inr)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Fees</dt>
              <dd>{inr.format(cart.fees_inr)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd className="pop" key={cart.total_inr}>
                {inr.format(cart.total_inr)}
              </dd>
            </div>
          </dl>
          <div className="mt-4 rounded-xl bg-background p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span>{budgetLabel}</span>
              <span className="font-semibold">{inr.format(budget)}</span>
            </div>
            {budget > 0 && (
              <progress
                aria-label="Cart total relative to budget"
                value={Math.min(cart.total_inr, budget)}
                max={budget}
                className="mt-2 h-1.5 w-full accent-primary"
              />
            )}
            <p className="mt-2 flex items-center gap-2 text-muted-foreground">
              <Clock3 size={14} aria-hidden />
              {cart.eta_minutes === null
                ? "ETA needs delivery coordinates"
                : `${cart.eta_minutes} min estimated delivery`}
            </p>
            {cart.issues.length > 0 ? (
              <p className="mt-2 font-semibold text-destructive">
                Review required:{" "}
                {cart.issues
                  .map((issue) => issue.toLowerCase().replaceAll("_", " "))
                  .join(", ")}
              </p>
            ) : (
              <p className="mt-2 flex items-center gap-2 text-[#176348]">
                <ShieldCheck size={14} aria-hidden />
                Meets your saved food restrictions
              </p>
            )}
          </div>
          {checkout ? (
            <Button
              type="button"
              onClick={checkout}
              disabled={working}
              className="mt-4 w-full"
            >
              Review in chat
            </Button>
          ) : (
            <Button asChild className="mt-4 w-full">
              <Link href="/checkout">Go to checkout</Link>
            </Button>
          )}
        </>
      )}
      {problem && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {problem}
        </p>
      )}
    </section>
  );
}
