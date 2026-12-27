import "server-only";
import { eq, sql } from "drizzle-orm";
import { apiTokens } from "@/lib/db/schema";
import { opaqueToken, tokenDigest, type SessionPrincipal } from "./credentials";
import type { AuthDatabase } from "./database";

export async function issueGenieToken(
  db: AuthDatabase,
  principal: SessionPrincipal,
) {
  const token = opaqueToken();
  const digest = tokenDigest(token);
  await db.insert(apiTokens).values({
    user_id: principal.userId,
    scope: "genie",
    token_digest: digest,
    expires_at: sql`statement_timestamp() + interval '75 seconds'`,
  });
  return {
    token,
    revoke: async () => {
      await db
        .update(apiTokens)
        .set({ revoked_at: sql`statement_timestamp()` })
        .where(eq(apiTokens.token_digest, digest));
    },
  };
}
