import "server-only";
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { authRateLimits } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import type { AuthDatabase } from "./database";

export async function rateLimit(
  db: AuthDatabase,
  secret: string,
  bucket: string,
  subject: string,
  limit: number,
) {
  const key = createHmac("sha256", secret)
    .update(JSON.stringify([bucket, subject]))
    .digest("hex");
  const nextExpiry = sql`statement_timestamp() + INTERVAL '15 minutes'`;
  const expired = sql`${authRateLimits.expires_at} <= statement_timestamp()`;
  const [attempt] = await db
    .insert(authRateLimits)
    .values({ key, hits: 1, expires_at: nextExpiry })
    .onConflictDoUpdate({
      target: authRateLimits.key,
      set: {
        hits: sql`CASE WHEN ${expired} THEN 1 ELSE least(${authRateLimits.hits} + 1, 1000000) END`,
        expires_at: sql`CASE WHEN ${expired} THEN ${nextExpiry} ELSE ${authRateLimits.expires_at} END`,
      },
    })
    .returning({ hits: authRateLimits.hits });
  if (attempt.hits > limit) {
    throw new ApiError(
      "RATE_LIMITED",
      429,
      "Too many requests. Try again later.",
      { "Retry-After": "900" },
    );
  }
}
