import Link from "next/link";
import { CartWorkspace } from "@/components/cart/cart-workspace";
import { PageHeading } from "@/components/storefront/page-heading";
import { Button } from "@/components/ui/button";
import { requireWebActor } from "@/lib/auth/web-session";
import { viewCart } from "@/lib/commerce/cart";

export default async function CartPage() {
  const { db, actor } = await requireWebActor();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 lg:py-11">
      <PageHeading
        title="Cart"
        description="Review your dishes and adjust quantities before checkout."
        action={
          <Button asChild variant="outline">
            <Link href="/discover">Keep browsing</Link>
          </Button>
        }
      />
      <CartWorkspace initial={await viewCart(db, actor)} />
    </div>
  );
}
