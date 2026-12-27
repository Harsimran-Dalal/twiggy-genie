import "server-only";
import { ApiError } from "@/lib/errors";
import { log } from "@/lib/logger";

export function apiJson<T>(data: T, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { ...init, headers });
}

export function apiFailure(error: unknown) {
  if (error instanceof ApiError) {
    return apiJson(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers: error.headers },
    );
  }
  log("error", "api.unexpected_error");
  return apiJson(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "The request could not be completed.",
      },
    },
    { status: 500 },
  );
}
