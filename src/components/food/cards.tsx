"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Star,
  Clock3,
  Plus,
  X,
  Sparkles,
  Minus,
} from "lucide-react";
import { FoodImage } from "./FoodImage";
import { RestaurantImage } from "./RestaurantImage";
import { Button } from "@/components/ui/button";
import { inr } from "@/lib/commerce/presentation";
import type {
  CategoryChoice,
  RestaurantSummary,
} from "@/lib/catalogue/card-summary";
import type { RecommendationAction } from "@/lib/ai/intent";
import type { Recommendation } from "@/types/genie";
import { announceCart, mutateCart } from "@/hooks/use-cart";
import { useRouter } from "next/navigation";

import { saveWish } from "@/lib/genie-wish";
export function Ask({
  message,
  children = "Ask Genie",
}: {
  message: string;
  children?: ReactNode;
}) {
  return (
    <Link className="ask" href="/genie?new=1" onClick={() => saveWish(message)}>
      <Sparkles size={14} aria-hidden />
      {children}
    </Link>
  );
}
export function Rail({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  return (
    <section className="rail-section">
      <div className="flex items-center justify-between gap-2">
        <h2>{title}</h2>
        <div className="flex gap-2">
          {[-1, 1].map((dir) => (
            <button
              type="button"
              key={dir}
              className="round"
              aria-label={(dir < 0 ? "Previous " : "Next ") + title}
              onClick={() =>
                rail.current?.scrollBy({
                  left: dir * rail.current.clientWidth * 0.78,
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                })
              }
            >
              {dir < 0 ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
            </button>
          ))}
        </div>
      </div>
      <div ref={rail} className="rail">
        {children}
      </div>
    </section>
  );
}
export function Categories({
  choices,
  select,
  selected,
}: {
  choices: CategoryChoice[];
  select?: (term: string) => void;
  selected?: string;
}) {
  return (
    <Rail title="What are you craving?">
      {choices.map(({ label, dishName }) => {
        const content = (
          <>
            <span className="relative block aspect-square overflow-hidden rounded-full">
              <FoodImage name={dishName} sizes="110px" />
            </span>
            {label}
          </>
        );
        return select ? (
          <button
            className="category"
            key={label}
            aria-pressed={selected === label}
            onClick={() => select(label)}
          >
            {content}
          </button>
        ) : (
          <Link
            className="category"
            key={label}
            href={"/discover?mode=dish&q=" + encodeURIComponent(label)}
          >
            {content}
          </Link>
        );
      })}
    </Rail>
  );
}
export function RestaurantCard({ place }: { place: RestaurantSummary }) {
  const focused =
    place.match_reason === "dish" || place.match_reason === "combined";
  const eta = place.minimum_matching_eta;
  return (
    <article className="place-card tile relative">
      <div className="relative aspect-video overflow-hidden">
        <RestaurantImage
          cuisine={place.cuisine}
          name={place.representativeName}
          image={place.representative_image}
        />
        <span className="rating">
          <Star size={13} fill="currentColor" />
          {place.rating}
        </span>
      </div>
      <div className="p-4">
        <h3>{place.display_name}</h3>
        <p>
          {place.cuisine} · {place.is_open ? "Open" : "Closed"}
          {eta !== null && " \u00b7 Fastest " + eta + " min"}
        </p>
        <p>
          {place.matching_dish_count} {focused ? "matching" : "eligible"} dishes{" "}
          {place.matching_dish_count > 0 &&
            " · From ₹" + place.minimum_matching_price}
        </p>
        {focused && <p>{place.dishNames.join(" \u00b7 ")}</p>}
        <div className="mt-3 flex justify-between text-xs font-bold">
          <span className="text-green-800">
            {place.hasVegetarian ? "Veg options" : ""}
          </span>
          <Link
            className="text-primary after:absolute after:inset-0"
            href={"/restaurants/" + place.restaurant_id}
            prefetch={false}
            aria-label={"View menu for " + place.display_name}
          >
            View menu <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
export function fly(element: HTMLElement | null) {
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  const target = Array.from(
    document.querySelectorAll<HTMLElement>("[data-bag]"),
  ).find((el) => el.getBoundingClientRect().width > 0);
  if (!target) return;
  const end = target.getBoundingClientRect();
  target.animate([{ scale: "1" }, { scale: "1.22" }, { scale: "1" }], {
    duration: 400,
  });
  const image = element.querySelector("img");
  if (!image) return;
  const rect = image.getBoundingClientRect();
  const copy = image.cloneNode() as HTMLImageElement;
  copy.alt = "";
  copy.style.cssText =
    "position:fixed;pointer-events:none;border-radius:50%;z-index:150;width:64px;height:64px;object-fit:cover;left:" +
    rect.left +
    "px;top:" +
    rect.top +
    "px";
  document.body.append(copy);
  copy.animate(
    [
      { transform: "scale(1)" },
      {
        transform:
          "translate(" +
          (end.left - rect.left) +
          "px," +
          (end.top - rect.top) +
          "px) scale(.2)",
        opacity: 0.25,
      },
    ],
    { duration: 470, easing: "ease-in" },
  ).onfinish = () => copy.remove();
}
export function FoodCard({
  dish,
  guest = false,
  onAction,
  disabled,
  quantity = 0,
  change,
}: {
  dish: Recommendation;
  guest?: boolean;
  onAction?: (message: string, action: RecommendationAction) => void;
  disabled?: boolean;
  quantity?: number;
  change?: (quantity: number) => Promise<void>;
}) {
  const router = useRouter();
  const modal = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLElement>(null);
  const lock = useRef(false);
  const [count, setCount] = useState(dish.quantity ?? 1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [added, setAdded] = useState(false);
  const title = dish.name;
  async function add(n: number) {
    if (lock.current || disabled) return;
    if (guest) {
      saveWish("Show dish " + dish.dish_id);
      router.push("/login");
      return;
    }
    if (onAction) {
      modal.current?.close();
      onAction(`Add ${n} x ${title} from ${dish.restaurant_name}`, {
        kind: "add",
        dish_id: dish.dish_id,
        quantity: n,
      });
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setAdded(false);
    try {
      if (change) await change(quantity + n);
      else {
        const updated = await mutateCart({
          operation: "add",
          dish_id: dish.dish_id,
          quantity: n,
        });
        announceCart(updated);
      }
      modal.current?.close();
      if (n > 0) {
        fly(root.current);
        setAdded(true);
        setTimeout(() => setAdded(false), 2100);
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Please check the cart.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const diet =
    dish.veg_type === "veg"
      ? dish.jain_friendly
        ? "Jain friendly"
        : "Veg"
      : dish.veg_type === "egg"
        ? "Egg"
        : "Non-veg";
  const tags = (
    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
      <span
        className={dish.veg_type === "veg" ? "text-green-800" : "text-red-800"}
      >
        ◉ {diet}
      </span>
      <span>Spice {dish.spice_level}/5</span>
      {dish.eta_minutes !== null && (
        <span className="inline-flex items-center gap-1">
          <Clock3 size={13} />
          {dish.eta_minutes} min
        </span>
      )}
    </div>
  );
  const allergens = dish.allergens.length
    ? "Contains " + dish.allergens.map((a) => a.replaceAll("_", " ")).join(", ")
    : "No listed allergens";
  const actions = onAction ? (
    <>
      {(
        [
          ["similar", "Show similar"],
          ["cheaper", "Find cheaper"],
          ["milder", "Less spicy"],
          ["ask", "Ask Genie"],
        ] as const
      ).map(([kind, label]) => (
        <button
          key={kind}
          className="ask"
          disabled={disabled}
          onClick={() => {
            modal.current?.close();
            onAction(`${label} - ${title} from ${dish.restaurant_name}`, {
              kind,
              dish_id: dish.dish_id,
            });
          }}
        >
          {label}
        </button>
      ))}
    </>
  ) : (
    <Ask message={"Show dish " + dish.dish_id} />
  );
  return (
    <article
      ref={root}
      id={onAction ? undefined : dish.dish_id}
      data-dish={dish.dish_id}
      className="tile food-card"
    >
      <button
        type="button"
        className="relative block aspect-[1.85] w-full overflow-hidden"
        aria-label={
          "View details for " +
          title +
          (dish.rating === undefined ? "" : " · " + dish.rating)
        }
        onClick={() => {
          setCount(1);
          modal.current?.showModal();
        }}
      >
        <FoodImage name={title} image={dish.image} />
        {dish.rating !== undefined && (
          <span className="rating">
            <Star size={12} fill="currentColor" />
            {dish.rating}
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        {tags}
        <h3>
          <button
            className="text-left"
            onClick={() => modal.current?.showModal()}
          >
            {title}
          </button>
        </h3>
        <Link
          className="text-[13px] text-muted-foreground hover:underline"
          href={"/restaurants/" + dish.restaurant_id}
          prefetch={false}
        >
          {dish.restaurant_name}
        </Link>
        <p className="text-xs text-muted-foreground">
          {allergens}
          {dish.prep_minutes !== undefined &&
            ` \u00b7 ${dish.prep_minutes} min prep`}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-1">
          <strong>
            {dish.quantity && dish.total_price !== undefined
              ? `${inr.format(dish.total_price)} for ${dish.quantity}`
              : inr.format(dish.price_inr)}
          </strong>
          {quantity && change ? (
            <div className="step">
              <button
                disabled={busy}
                onClick={() => void add(-1)}
                aria-label={"Decrease " + title}
              >
                −
              </button>
              {quantity}
              <button
                disabled={busy}
                onClick={() => void add(1)}
                aria-label={"Increase " + title}
              >
                +
              </button>
            </div>
          ) : (
            <Button
              variant="outline"
              className="add"
              aria-label={"Add " + title}
              disabled={busy || disabled}
              onClick={() => void add(dish.quantity ?? 1)}
            >
              <Plus size={15} />
              {busy ? "Adding…" : "Add"}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border">
          <button className="ask" onClick={() => modal.current?.showModal()}>
            View details
          </button>
          {actions}
        </div>
        {added && (
          <span role="status" className="toast">
            {title} added to your cart.
          </span>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <dialog ref={modal} aria-label={title} className="dish-modal">
        <div className="relative aspect-[1.65]">
          <FoodImage name={title} image={dish.image} sizes="480px" />
          <button
            aria-label="Close details"
            className="round absolute top-3 right-3"
            onClick={() => modal.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-3 p-5">
          {tags}
          <h2>{title}</h2>
          <p>
            {dish.restaurant_name} · {inr.format(dish.price_inr)} each
          </p>
          <p>{allergens}</p>
          {dish.prep_minutes !== undefined && (
            <p>{dish.prep_minutes} min preparation</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="step">
              <button
                aria-label="Decrease quantity"
                disabled={count === 1}
                onClick={() => setCount(count - 1)}
              >
                <Minus size={15} />
              </button>
              {count}
              <button
                aria-label="Increase quantity"
                disabled={count >= 50}
                onClick={() => setCount(count + 1)}
              >
                <Plus size={15} />
              </button>
            </div>
            <Button disabled={busy || disabled} onClick={() => void add(count)}>
              {guest ? "Sign in to add" : "Add to cart"}
            </Button>
          </div>
          {actions}
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
    </article>
  );
}
