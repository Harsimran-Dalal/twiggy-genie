import {
  browseParams,
  browseFilters,
  type BrowseParams,
} from "@/lib/catalogue/storefront-query";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import { RestaurantImage } from "@/components/food/RestaurantImage";
import { Ask } from "@/components/food/cards";
import { Browse } from "@/components/food/browse";
import { viewCart } from "@/lib/commerce/cart";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { browseMenu, summarizeRestaurant } from "@/lib/commerce/catalogue";
import { ApiError } from "@/lib/errors";
import { restaurantId } from "@/lib/validators/commerce";

export default async function MenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurant_id: string }>;
  searchParams: Promise<BrowseParams>;
}) {
  const { db, actor } = await requireWebActor();
  const parsed = restaurantId.safeParse((await params).restaurant_id);
  if (!parsed.success) notFound();
  const query = browseParams(await searchParams, true);
  const [{ menu, hasLocation }, cart] = await Promise.all([
    browseMenu(db, actor, parsed.data, (hasLocation) =>
      browseFilters(query, hasLocation, true),
    ).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    }),
    viewCart(db, actor),
  ]);
  const restaurant = menu.restaurant;
  const place = summarizeRestaurant(restaurant, menu?.dishes ?? []);
  const eta = Math.min(
    ...(menu?.dishes.map((d) => d.eta_minutes ?? Infinity) ?? []),
  );
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-11">
      <Link
        href="/discover"
        className="mb-6 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary"
      >
        <ArrowLeft size={16} aria-hidden />
        Discover restaurants
      </Link>
      <div className="menu-hero">
        <div className="relative min-h-44 overflow-hidden rounded-2xl">
          <RestaurantImage
            cuisine={restaurant.cuisine}
            name={place.representative_dish?.name}
            image={place.representative_image}
          />
        </div>
        <div>
          <PageHeading
            title={restaurant.display_name}
            description={`${restaurant.cuisine} · ${restaurant.city}`}
            action={
              <Button variant="outline" asChild>
                <Link href="/cart">View cart</Link>
              </Button>
            }
          />
          <p className="mb-5 flex items-center gap-2 text-sm font-semibold">
            <Star size={16} aria-hidden />
            {restaurant.rating} out of 5 <span aria-hidden>·</span>
            {restaurant.is_open ? "Open" : "Closed"}
            {Number.isFinite(eta) && " · From " + eta + " min"}
          </p>
          {restaurant.display_name !== restaurant.original_name && (
            <p className="text-xs text-muted-foreground">
              Catalogue name {"\u00b7"} {restaurant.original_name}
            </p>
          )}
          <Ask message={"Show menu for " + restaurant.restaurant_id}>
            Ask Genie about this menu
          </Ask>
        </div>
      </div>
      {restaurant.is_open ? (
        <Browse
          menu={place}
          query={query}
          hasLocation={hasLocation}
          cart={cart}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-border p-7 text-muted-foreground">
          {restaurant.is_open
            ? "This menu has no dishes that meet your current restrictions."
            : "This restaurant is currently closed."}
        </p>
      )}
    </div>
  );
}
