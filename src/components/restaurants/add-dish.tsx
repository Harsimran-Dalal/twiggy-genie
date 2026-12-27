"use client";

import { useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { announceCart, mutateCart } from "@/hooks/use-cart";

export function AddDish({ dishId, name }: { dishId: string; name: string }) {
  const busy = useRef(false);
  const [state, setState] = useState<"idle" | "working" | "added">("idle");
  const [error, setError] = useState("");
  async function add() {
    if (busy.current) return;
    busy.current = true;
    setState("working");
    setError("");
    try {
      await mutateCart({ operation: "add", dish_id: dishId, quantity: 1 });
      announceCart();
      setState("added");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not add this dish.",
      );
      setState("idle");
    } finally {
      busy.current = false;
    }
  }
  return (
    <div className="min-w-0">
      <Button
        type="button"
        variant="outline"
        className="px-3"
        disabled={state === "working"}
        aria-label={`Add ${name}`}
        onClick={() => void add()}
      >
        {state === "added" ? (
          <Check size={15} aria-hidden />
        ) : (
          <Plus size={15} aria-hidden />
        )}
        {state === "working" ? "Adding…" : state === "added" ? "Added" : "Add"}
      </Button>
      {state === "added" && (
        <span role="status" className="sr-only">
          {name} added to your cart.
        </span>
      )}
      {error && (
        <p role="alert" className="mt-2 max-w-[24ch] text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
