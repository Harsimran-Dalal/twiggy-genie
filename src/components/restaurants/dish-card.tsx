import type { z } from "zod";
import { Clock3, Flame, Leaf } from "lucide-react";
import type { menuOutput } from "@/lib/commerce/output";
import { inr } from "@/lib/commerce/presentation";
import type { ReactNode } from "react";

export type BrowseDish = z.output<typeof menuOutput>["dishes"][number];

export function DishCard({
  dish,
  action,
}: {
  dish: Pick<
    BrowseDish,
    | "dish_id"
    | "name"
    | "price_inr"
    | "eta_minutes"
    | "veg_type"
    | "jain_friendly"
    | "allergens"
    | "spice_level"
  >;
  action?: ReactNode;
}) {
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-[0_4px_12px_#40301908]">
      <div className="flex flex-wrap gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${dish.veg_type === "veg" ? "bg-[#e5f1e9] text-[#11563b]" : "bg-muted text-muted-foreground"}`}
        >
          {dish.veg_type === "veg" && <Leaf size={12} aria-hidden />}
          {dish.veg_type === "veg"
            ? dish.jain_friendly
              ? "Jain friendly"
              : "Vegetarian"
            : dish.veg_type === "egg"
              ? "Contains egg"
              : "Non-vegetarian"}
        </span>
        {dish.spice_level >= 4 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
            <Flame size={12} aria-hidden />
            Spicy
          </span>
        )}
      </div>
      <h3 className="mt-3 text-sm leading-snug font-semibold">{dish.name}</h3>
      {dish.allergens.length > 0 && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Contains{" "}
          {dish.allergens.map((item) => item.replaceAll("_", " ")).join(", ")}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
        <p className="flex flex-wrap items-center gap-2 text-sm font-bold tabular-nums">
          {inr.format(dish.price_inr)}
          {dish.eta_minutes !== null && (
            <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
              <Clock3 size={13} aria-hidden />
              {dish.eta_minutes} min
            </span>
          )}
        </p>
        {action}
      </div>
    </article>
  );
}
