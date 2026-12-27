import { searchRestaurants } from "@/lib/commerce/catalogue";
import { deliveredMemory } from "@/lib/commerce/preference-memory";
import { mealWindow, mealWindows } from "@/lib/commerce/meal-time";
import { trackOrder } from "@/lib/commerce/orders";
import { ApiError } from "@/lib/errors";
import { picks, quickStarts } from "@/lib/commerce/showcase";
import { notFound } from "next/navigation";
import { Chat } from "@/components/chat/chat";
import { genieStore } from "@/lib/ai/store";
import { readProfile } from "@/lib/auth/accounts";
import { requireWebActor } from "@/lib/auth/web-session";
import { viewCart } from "@/lib/commerce/cart";
import { z } from "zod";

export default async function GeniePage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; new?: string }>;
}) {
  const { db, actor } = await requireWebActor();
  const { c, new: fresh } = await searchParams;
  const store = genieStore(db, actor.userId);
  if (c !== undefined && !z.uuid().safeParse(c).success) notFound();
  const thread = (
    c ? store.load(c) : fresh === "1" ? Promise.resolve(null) : store.latest()
  ).then(async (saved) => {
    if (c && !saved) notFound();
    const initialOrder = saved?.lastOrderId
      ? await trackOrder(db, actor, saved.lastOrderId).catch(
          (error: unknown) => {
            if (error instanceof ApiError && error.status === 404)
              return undefined;
            throw error;
          },
        )
      : undefined;
    return { saved, initialOrder };
  });
  const [{ saved, initialOrder }, recent, profile, cart, memory, places] =
    await Promise.all([
      thread,
      store.recent(),
      readProfile(db, actor),
      viewCart(db, actor),
      deliveredMemory(db, actor),
      searchRestaurants(db, actor, { limit: 50 }).then(
        (result) => result.restaurants,
      ),
    ]);
  const meal = mealWindow();
  const eligible = places.flatMap((p) =>
    p.matching_dishes.map((d) => ({ ...d, restaurant_name: p.display_name })),
  );
  const byId = new Map(eligible.map((d) => [d.dish_id, d]));
  const cards: Record<number, typeof eligible> = {};
  saved?.history.forEach((entry, i) => {
    const found = entry.dishIds?.flatMap((id) => byId.get(id) ?? []);
    if (found?.length) cards[i] = found;
  });
  return (
    <Chat
      key={c ?? (fresh === "1" ? "empty" : "latest")}
      conversationId={saved?.id}
      history={
        saved?.history.map(({ role, content }) => ({ role, content })) ?? []
      }
      initialCards={cards}
      quick={quickStarts(eligible)}
      recent={recent.map((thread) => ({
        ...thread,
        title: thread.title
          .replace(
            /\bD\d{4}\b/gi,
            (id) => byId.get(id.toUpperCase())?.name ?? "selected dish",
          )
          .replace(
            /\bR\d{3}\b/gi,
            (id) =>
              places.find((p) => p.restaurant_id === id.toUpperCase())
                ?.display_name ?? "selected restaurant",
          ),
      }))}
      firstName={profile.name?.trim().split(/\s+/)[0] ?? ""}
      picks={picks(places, profile.preferredCuisines, memory, meal)}
      mealTitle={mealWindows[meal].title}
      initialOrder={initialOrder}
      initialCart={cart}
      city={profile.city}
      diet={profile.diet}
      locationReady={Boolean(
        profile.address &&
        profile.latitude !== null &&
        profile.longitude !== null,
      )}
    />
  );
}
