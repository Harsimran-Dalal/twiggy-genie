import type { NextRequest } from "next/server";
import { handleOrderRequest } from "@/lib/commerce/order-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ order_id: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  return handleOrderRequest(request, (await params).order_id, "track");
}

export async function DELETE(request: NextRequest, { params }: Context) {
  return handleOrderRequest(request, (await params).order_id, "cancel");
}
