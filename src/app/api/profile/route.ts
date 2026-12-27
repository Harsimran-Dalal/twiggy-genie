import type { NextRequest } from "next/server";
import { handleAuthRequest } from "@/lib/auth/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return handleAuthRequest("readProfile", request);
}

export function PATCH(request: NextRequest) {
  return handleAuthRequest("editProfile", request);
}
