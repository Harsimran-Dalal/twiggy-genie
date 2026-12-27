import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { apiTokens, sessions, users } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import type { AuthDatabase } from "./database";

export type SessionPrincipal = {
  userId: string;
  sessionId: string;
};

export function opaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

const isOpaqueToken = (token: string | undefined): token is string =>
  token !== undefined && /^[A-Za-z0-9_-]{43}$/.test(token);

export async function authenticateSession(
  db: AuthDatabase,
  token: string | undefined,
): Promise<SessionPrincipal | null> {
  if (!isOpaqueToken(token)) return null;
  const [principal] = await db
    .select({ userId: sessions.user_id, sessionId: sessions.id })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.user_id))
    .where(
      and(
        eq(sessions.token_digest, tokenDigest(token)),
        eq(users.kind, "web"),
        isNull(sessions.revoked_at),
        gt(sessions.expires_at, sql`statement_timestamp()`),
      ),
    );
  return principal ?? null;
}

export async function requireSession(
  db: AuthDatabase,
  token: string | undefined,
) {
  const principal = await authenticateSession(db, token);
  if (!principal)
    throw new ApiError("UNAUTHENTICATED", 401, "Sign in to continue.");
  return principal;
}

export function readBearerToken(headers: Headers) {
  return /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(
    headers.get("authorization") ?? "",
  )?.[1];
}

export async function authenticateBearer(db: AuthDatabase, headers: Headers) {
  const token = readBearerToken(headers);
  if (!token) return null;
  const [principal] = await db
    .select({
      userId: apiTokens.user_id,
      scope: apiTokens.scope,
      expiresAt: apiTokens.expires_at,
    })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.user_id))
    .where(
      and(
        eq(apiTokens.token_digest, tokenDigest(token)),
        isNull(apiTokens.revoked_at),
        gt(apiTokens.expires_at, sql`statement_timestamp()`),
        or(
          and(eq(apiTokens.scope, "evaluation"), eq(users.kind, "evaluation")),
          and(eq(apiTokens.scope, "genie"), eq(users.kind, "web")),
        ),
      ),
    );
  return principal ?? null;
}

export async function revokeSession(
  db: Pick<AuthDatabase, "update">,
  token: string | undefined,
) {
  if (!isOpaqueToken(token)) return;
  await db
    .update(sessions)
    .set({ revoked_at: sql`statement_timestamp()` })
    .where(
      and(
        eq(sessions.token_digest, tokenDigest(token)),
        isNull(sessions.revoked_at),
      ),
    );
}
