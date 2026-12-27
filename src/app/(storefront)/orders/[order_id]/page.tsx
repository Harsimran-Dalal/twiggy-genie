import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderTracking } from "@/components/orders/order-tracking";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { trackOrder } from "@/lib/commerce/orders";
import { ApiError } from "@/lib/errors";
import { orderInput } from "@/lib/validators/commerce";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ order_id: string }>;
}) {
  const { db, actor } = await requireWebActor();
  const parsed = orderInput.safeParse(await params);
  if (!parsed.success) notFound();
  const order = await trackOrder(db, actor, parsed.data.order_id).catch(
    (error) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    },
  );
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Track your order"
        description="Follow your simulated order from the kitchen to delivery."
        action={
          <Button variant="outline" asChild>
            <Link href="/orders">Back to orders</Link>
          </Button>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <OrderTracking key={order.order_id} initial={order} />
      </div>
    </div>
  );
}
