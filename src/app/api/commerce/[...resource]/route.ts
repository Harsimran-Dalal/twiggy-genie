import type { NextRequest } from "next/server";
import { handleCommerceRequest } from "@/lib/commerce/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function dispatch(
  request: NextRequest,
  { params }: { params: Promise<{ resource: string[] }> },
) {
  return handleCommerceRequest(request, (await params).resource);
}

export {
  dispatch as GET,
  dispatch as POST,
  dispatch as PATCH,
  dispatch as DELETE,
};
