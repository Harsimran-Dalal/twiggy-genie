import {
  categoryChoices,
  restaurantCardSummary,
} from "@/lib/catalogue/card-summary";
import Link from "next/link";
import { cookies } from "next/headers";
import { authenticateSession } from "@/lib/auth/credentials";
import { sessionCookie, getAuthOrigin } from "@/lib/auth/settings";
import { readProfile } from "@/lib/auth/accounts";
import { getDatabase } from "@/lib/db";
import { catalogueCities } from "@/lib/validators/catalogue";
import {
  deliveredMemory,
  type DeliveredMemory,
} from "@/lib/commerce/preference-memory";
import { mealWindow, mealWindows } from "@/lib/commerce/meal-time";
import { showcase, picks, type Place } from "@/lib/commerce/showcase";
import { Categories, FoodCard, RestaurantCard } from "@/components/food/cards";
import { Hero, Walkthrough } from "@/components/storefront/hero";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ city?: string }>;
}) {
  const requested = (await searchParams).city;
  let city: string =
    catalogueCities.find((c) => c === requested) ?? "Bengaluru";
  const jar = await cookies();
  let places: Place[] = [],
    name = "",
    preferred: string[] = [];
  let memory: DeliveredMemory | undefined;
  try {
    const token = jar.get(sessionCookie(getAuthOrigin()).name)?.value;
    const db = getDatabase(),
      actor = token ? await authenticateSession(db, token) : null;
    if (actor) {
      const profile = await readProfile(db, actor);
      city = profile.city;
      name = profile.name?.split(" ")[0] || "Profile";
      preferred = profile.preferredCuisines;
      memory = await deliveredMemory(db, actor);
    }
    places = await showcase(db, city, actor ?? undefined);
  } catch {
    places = [];
  }
  const meal = mealWindow();
  const dishes = picks(places, preferred, memory, meal);
  return (
    <div className="home">
      <Hero city={city} name={name} dishes={dishes} />
      <main className="wrap">
        {places.length ? (
          <>
            <Categories choices={categoryChoices(places)} />
            <div className="section-title">
              <h2>{mealWindows[meal].title}</h2>
              <span>
                {name
                  ? "Based on your preferences"
                  : "Sample menu · " + city + " · Sign in for dietary checks"}
              </span>
            </div>
            <div className="product-grid picks">
              {dishes.slice(0, 4).map((d) => (
                <FoodCard key={d.dish_id} dish={d} guest={!name} />
              ))}
            </div>
            <div className="section-title">
              <h2>Explore restaurants</h2>
              <Link href="/discover">View all restaurants →</Link>
            </div>
            <div className="product-grid">
              {places.slice(0, 3).map((p) => (
                <RestaurantCard
                  key={p.restaurant_id}
                  place={restaurantCardSummary(p)}
                />
              ))}
            </div>
          </>
        ) : (
          <p>
            There are no menus to show right now.{" "}
            <Link className="ask" href="/discover">
              Try discovery
            </Link>
          </p>
        )}
        <Walkthrough />
      </main>
      <footer className="wrap flex flex-wrap items-center gap-5 border-t border-border py-8 text-sm">
        <h2 className="font-bold">Twiggy Genie</h2>
        <span>
          Simulated orders only. No payments or real deliveries. Food images are
          illustrative.
        </span>
        <Link href="/profile">My profile</Link>
        <a href="/healthz">Check service status</a>
      </footer>
    </div>
  );
}
