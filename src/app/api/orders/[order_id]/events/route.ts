import type { NextRequest } from "next/server";
import { handleOrderRequest } from "@/lib/commerce/order-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ order_id: string }> },
) {
  return handleOrderRequest(request, (await params).order_id, "events");
}
