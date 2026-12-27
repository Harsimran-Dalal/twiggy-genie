import "server-only";
import type { z } from "zod";
import { ApiError } from "@/lib/errors";

export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.output<T>> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  ) {
    throw new ApiError(
      "UNSUPPORTED_MEDIA_TYPE",
      415,
      "Send an application/json request.",
    );
  }
  const reader = request.body?.getReader();
  if (!reader)
    throw new ApiError("INVALID_INPUT", 400, "Request data is required.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let json = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8192) {
        await reader.cancel();
        throw new ApiError("PAYLOAD_TOO_LARGE", 413, "Request is too large.");
      }
      json += decoder.decode(value, { stream: true });
    }
    json += decoder.decode();
    const parsed = schema.safeParse(JSON.parse(json));
    if (parsed.success) return parsed.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
  } finally {
    reader.releaseLock();
  }
  throw new ApiError(
    "INVALID_INPUT",
    400,
    "Check the request fields and try again.",
  );
}
