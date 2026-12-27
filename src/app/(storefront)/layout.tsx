import type { ReactNode } from "react";
import { StorefrontFrame } from "@/components/storefront/shell";
export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <StorefrontFrame>{children}</StorefrontFrame>;
}
