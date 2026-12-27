import { restaurantDisplayName } from "@/lib/catalogue/restaurant-branding";
import { FoodImage } from "@/components/food/FoodImage";
import Link from "next/link";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { listOrders } from "@/lib/commerce/orders";
import { inr, orderLabels } from "@/lib/commerce/presentation";

const date = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export default async function OrdersPage() {
  const { db, actor } = await requireWebActor();
  const orders = await listOrders(db, actor);
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="My orders"
        description="Find your recent orders and open any order to see its live status."
      />
      {!orders.length ? (
        <section className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <ShoppingBag size={25} className="mx-auto text-primary" aria-hidden />
          <h2 className="mt-3 font-serif text-2xl">No orders yet</h2>
          <Button asChild className="mt-4">
            <Link href="/discover">Find something to eat</Link>
          </Button>
        </section>
      ) : (
        <ul className="grid gap-4">
          {orders.map((order) => (
            <li
              key={order.order_id}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-start gap-3">
                {order.items[0] && (
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl">
                    <FoodImage name={order.items[0].name} sizes="64px" />
                  </span>
                )}
                <div>
                  <h2 className="font-serif text-2xl tracking-tight">
                    {restaurantDisplayName(
                      order.restaurant_id,
                      order.restaurant_name,
                    )}
                  </h2>
                  <time
                    className="mt-1 block text-xs text-muted-foreground"
                    dateTime={order.placed_at}
                  >
                    {date.format(new Date(order.placed_at))}
                  </time>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                  {orderLabels[order.status]}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {order.items
                    .map((item) => `${item.quantity} × ${item.name}`)
                    .join(" · ")}
                </p>
                <span className="text-sm font-bold">
                  {inr.format(order.total_inr)}
                </span>
              </div>
              <Link
                href={`/orders/${order.order_id}`}
                aria-label={`Open order from ${restaurantDisplayName(order.restaurant_id, order.restaurant_name)} placed ${date.format(new Date(order.placed_at))}`}
                className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                Open order <ArrowUpRight size={15} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
