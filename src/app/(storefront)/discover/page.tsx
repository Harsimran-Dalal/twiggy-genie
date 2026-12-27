import {
  categoryChoices,
  restaurantCardSummary,
} from "@/lib/catalogue/card-summary";
import {
  browseFilters,
  browseParams,
  type BrowseParams,
} from "@/lib/catalogue/storefront-query";
import { Browse } from "@/components/food/browse";
import Link from "next/link";

import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { browseRestaurants } from "@/lib/commerce/catalogue";
import { dietLabels } from "@/lib/commerce/presentation";

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<BrowseParams>;
}) {
  const { db, actor } = await requireWebActor();
  const query = browseParams(await searchParams);
  const { profile, hasLocation, places, categoryPlaces, error } =
    await browseRestaurants(db, actor, (hasLocation) =>
      browseFilters(query, hasLocation),
    );
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Discover delicious food"
        description={`Explore eligible menus in ${profile.city}. Current diet: ${dietLabels[profile.diet]}.`}
        action={
          <Button asChild variant="outline">
            <Link href="/preferences">Edit preferences</Link>
          </Button>
        }
      />
      <Browse
        places={places.map(restaurantCardSummary)}
        searchError={error}
        categories={categoryChoices(categoryPlaces)}
        query={query}
        hasLocation={hasLocation}
      />
    </div>
  );
}
