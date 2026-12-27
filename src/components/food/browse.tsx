"use client";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { Ask, Categories, FoodCard, RestaurantCard } from "./cards";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import type {
  CategoryChoice,
  RestaurantSummary,
} from "@/lib/catalogue/card-summary";
import type { Place } from "@/lib/commerce/showcase";
import type { Cart } from "@/types/genie";
import { useCart, mutateCart } from "@/hooks/use-cart";
import { cuisines } from "@/lib/catalogue/food-taxonomy";
import {
  type BrowseQuery,
  filterChips,
  modes,
} from "@/lib/catalogue/storefront-query";

function Menu({ place, initial }: { place: Place; initial: Cart }) {
  const { cart, accept } = useCart(initial);
  return (
    <div className="product-grid">
      {place.matching_dishes.map((d) => {
        const quantity =
          cart.items.find((i) => i.dish_id === d.dish_id)?.quantity ?? 0;
        return (
          <FoodCard
            key={d.dish_id}
            dish={{ ...d, restaurant_name: place.display_name }}
            quantity={quantity}
            change={async (n) => {
              accept(
                await mutateCart(
                  n === 0
                    ? { operation: "remove", dish_id: d.dish_id }
                    : {
                        operation: quantity ? "set" : "add",
                        dish_id: d.dish_id,
                        quantity: n,
                      },
                ),
              );
            }}
          />
        );
      })}
    </div>
  );
}
export function Browse({
  places = [],
  menu,
  categories = [],
  query,
  cart,
  hasLocation,
  searchError,
}: {
  places?: RestaurantSummary[];
  menu?: Place;
  categories?: CategoryChoice[];
  query: BrowseQuery;
  cart?: Cart;
  hasLocation: boolean;
  searchError?: string;
}) {
  const [term, setTerm] = useState(query.q);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastHref = useRef("");
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const reset = () => {
      clearTimeout(timer.current);
      lastHref.current = "";
      setTerm(new URLSearchParams(location.search).get("q") ?? "");
    };
    window.addEventListener("popstate", reset);
    return () => window.removeEventListener("popstate", reset);
  }, []);
  const [pending, start] = useTransition();
  const [displayQuery, setDisplayQuery] = useOptimistic(query);
  const router = useRouter(),
    path = usePathname();
  function apply(changes: Partial<BrowseQuery>) {
    clearTimeout(timer.current);
    const next = { ...query, q: term.trim(), ...changes };
    const search = new URLSearchParams({
      q: next.q,
      cuisine: next.cuisine,
      mode: next.mode,
      filter: next.filters.join(","),
      sort: next.sort,
    });
    const href = path + "?" + search.toString();
    if (
      href === lastHref.current ||
      href === location.pathname + location.search
    )
      return;
    lastHref.current = href;
    start(() => {
      setDisplayQuery(next);
      router.push(href, { scroll: false });
    });
  }
  function clear() {
    setTerm("");
    apply({
      q: "",
      mode: "all",
      cuisine: "",
      filters: cart ? [] : ["Open now"],
      sort: "",
    });
  }
  const rank = (p: RestaurantSummary) =>
    query.sort === "Price"
      ? (p.minimum_matching_price ?? Infinity)
      : query.sort === "Fastest"
        ? (p.minimum_matching_eta ?? Infinity)
        : query.sort === "Rating"
          ? -p.rating
          : 0;
  const sorted = [...places].sort((a, b) => rank(a) - rank(b));
  const count =
    menu?.matching_dish_count ??
    sorted.reduce((n, p) => n + p.matching_dish_count, 0);
  const dishSearch =
    !!query.q &&
    query.mode !== "restaurant" &&
    query.mode !== "cuisine" &&
    (query.mode === "dish" ||
      sorted.some(
        (p) => p.match_reason === "dish" || p.match_reason === "combined",
      ));
  const title = cart
    ? "Dishes for you"
    : dishSearch
      ? "Restaurants serving " + query.q
      : "Restaurants";
  return (
    <>
      {!cart && (
        <Categories
          choices={categories}
          selected={displayQuery.q}
          select={(s) => {
            setTerm(s);
            apply({ q: s, mode: "dish" });
          }}
        />
      )}
      <form
        className={"filterbar " + (cart ? "menu-filter" : "")}
        onSubmit={(e) => {
          e.preventDefault();
          apply({});
        }}
      >
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Restaurant or dish"
            value={term}
            type="search"
            maxLength={120}
            placeholder={
              cart
                ? "Search this menu"
                : "Search for a dish, restaurant or cuisine"
            }
            onChange={(e) => {
              const q = e.target.value;
              setTerm(q);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => apply({ q: q.trim() }), 250);
            }}
          />
          <Button type="submit">
            <Search size={18} />
            Search
          </Button>
          {!cart && (
            <select
              aria-label="Cuisine"
              value={displayQuery.cuisine}
              onChange={(e) => apply({ cuisine: e.target.value })}
            >
              <option value="">All cuisines</option>
              {cuisines.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
          <select
            aria-label="Sort by"
            value={displayQuery.sort || "Recommended"}
            onChange={(e) => apply({ sort: e.target.value })}
          >
            {["Recommended", "Fastest", "Price", "Rating"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {!cart && (
          <div className="chips" role="group" aria-label="Search type">
            {modes.map(([value, name]) => (
              <button
                type="button"
                key={value}
                aria-pressed={displayQuery.mode === value}
                onClick={() => apply({ mode: value })}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <div className="chips" role="group" aria-label="Menu filters">
          {filterChips
            .filter(
              (f) =>
                (!cart || f !== "Open now") &&
                (hasLocation || f !== "Under 30 minutes"),
            )
            .map((f) => (
              <button
                type="button"
                aria-pressed={displayQuery.filters.includes(f)}
                key={f}
                onClick={() =>
                  apply({
                    filters: query.filters.includes(f)
                      ? query.filters.filter((x) => x !== f)
                      : [...query.filters, f],
                  })
                }
              >
                {f}
              </button>
            ))}
        </div>
      </form>
      <h2 className="section-title" id="matches">
        {title}
      </h2>
      <section aria-label="Search results" aria-busy={pending}>
        <p className="mb-4 text-sm text-muted-foreground">
          {pending
            ? "Updating results…"
            : cart
              ? `${count} dishes`
              : `${sorted.length} restaurants · ${count} ${dishSearch ? "matching" : "eligible"} dishes`}
        </p>
        {!count ? (
          <div className="tile p-6">
            <p>
              {searchError ??
                (query.q
                  ? "No restaurants serving this search match your current preferences."
                  : "No dishes match your current preferences and filters.")}
            </p>
            <div className="flex gap-4 flex-wrap">
              <button className="ask" onClick={clear}>
                Clear optional filters
              </button>
              <Ask
                message={
                  query.q
                    ? "Find food similar to " + query.q
                    : "Find food that matches my preferences"
                }
              />
            </div>
          </div>
        ) : cart && menu ? (
          <Menu
            initial={cart}
            place={{
              ...menu,
              matching_dishes: [...menu.matching_dishes].sort((a, b) =>
                query.sort === "Price"
                  ? a.price_inr - b.price_inr
                  : query.sort === "Fastest"
                    ? (a.eta_minutes ?? Infinity) - (b.eta_minutes ?? Infinity)
                    : query.sort === "Rating"
                      ? b.rating - a.rating
                      : 0,
              ),
            }}
          />
        ) : (
          <div className="product-grid">
            {sorted.map((place) => (
              <RestaurantCard key={place.restaurant_id} place={place} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
