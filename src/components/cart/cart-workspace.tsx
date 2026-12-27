"use client";
import { useCart } from "@/hooks/use-cart";
import type { Cart } from "@/types/genie";
import { CartPanel } from "./cart-panel";

export function CartWorkspace({ initial }: { initial: Cart }) {
  const { cart, edit, working, problem } = useCart(initial);
  return (
    <CartPanel cart={cart} edit={edit} working={working} problem={problem} />
  );
}
