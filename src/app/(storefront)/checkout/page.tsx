import Link from "next/link";
import { CheckoutFlow } from "@/components/orders/checkout-flow";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { viewCart } from "@/lib/commerce/cart";

export default async function CheckoutPage() {
  const { db, actor } = await requireWebActor();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Checkout"
        description="Review your delivery details and confirm your order."
        action={
          <Button variant="outline" asChild>
            <Link href="/cart">Back to cart</Link>
          </Button>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <CheckoutFlow cart={await viewCart(db, actor)} />
      </div>
    </div>
  );
}
