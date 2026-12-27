import "server-only";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import { apiTokens, sessions, userProfiles, users } from "@/lib/db/schema";
import { defaultLocations } from "@/lib/catalogue/city-centres";
import { ApiError } from "@/lib/errors";
import type {
  evalTokenInput,
  loginInput,
  profileInput,
  signupInput,
} from "@/lib/validators/auth";
import {
  opaqueToken,
  revokeSession,
  tokenDigest,
  type SessionPrincipal,
} from "./credentials";
import type { AuthDatabase } from "./database";
import { hashPassword, verifyPassword } from "./passwords";
import { evalTokenLifetimeSeconds, sessionLifetimeSeconds } from "./settings";

async function issueSession(
  db: Pick<AuthDatabase, "insert" | "update">,
  userId: string,
  previous: string | undefined,
) {
  const token = opaqueToken();
  await revokeSession(db, previous);
  await db.insert(sessions).values({
    user_id: userId,
    token_digest: tokenDigest(token),
    expires_at: sql`statement_timestamp() + ${sessionLifetimeSeconds} * INTERVAL '1 second'`,
  });
  return token;
}

function emailConflict(error: unknown): never {
  if (
    error instanceof Error &&
    typeof error.cause === "object" &&
    error.cause !== null &&
    "constraint" in error.cause &&
    error.cause.constraint === "users_email_lower_key"
  ) {
    throw new ApiError(
      "EMAIL_UNAVAILABLE",
      409,
      "That email address can’t be used.",
    );
  }
  throw error;
}

export async function signup(
  db: AuthDatabase,
  input: z.output<typeof signupInput>,
  previous: string | undefined,
) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          email: input.email,
          password_hash: passwordHash,
        })
        .returning({ id: users.id });
      await tx.insert(userProfiles).values({
        user_id: user.id,
        name: input.name,
        city: input.city,
        diet: input.diet,
        budget_paise: 40_000,
      });
      return issueSession(tx, user.id, previous);
    });
  } catch (error) {
    emailConflict(error);
  }
}

export async function login(
  db: AuthDatabase,
  input: z.output<typeof loginInput>,
  previous: string | undefined,
) {
  return db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id, hash: users.password_hash })
      .from(users)
      .where(
        and(sql`lower(${users.email}) = ${input.email}`, eq(users.kind, "web")),
      )
      .for("no key update");
    const verified = await verifyPassword(input.password, user?.hash);
    if (!user || !verified)
      throw new ApiError(
        "INVALID_CREDENTIALS",
        401,
        "Email or password is incorrect.",
      );
    return issueSession(tx, user.id, previous);
  });
}

export async function issueEvaluationToken(
  db: AuthDatabase,
  input: z.output<typeof evalTokenInput>,
) {
  const token = opaqueToken();
  const [latitude, longitude] = defaultLocations[input.city];
  await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ kind: "evaluation" })
      .returning({ id: users.id });
    await tx.insert(userProfiles).values({
      user_id: user.id,
      city: input.city,
      diet: input.diet,
      allergens: input.allergens,
      budget_paise: input.budget,
      address: `Simulator delivery point, ${input.city}`,
      latitude,
      longitude,
    });
    await tx.insert(apiTokens).values({
      user_id: user.id,
      scope: "evaluation",
      token_digest: tokenDigest(token),
      expires_at: sql`statement_timestamp() + ${evalTokenLifetimeSeconds} * INTERVAL '1 second'`,
    });
  });
  return token;
}

export async function readProfile(
  db: Pick<AuthDatabase, "select">,
  principal: SessionPrincipal,
) {
  const [row] = await db
    .select({
      name: userProfiles.name,
      email: users.email,
      city: userProfiles.city,
      diet: userProfiles.diet,
      allergens: userProfiles.allergens,
      budgetPaise: userProfiles.budget_paise,
      address: userProfiles.address,
      latitude: userProfiles.latitude,
      longitude: userProfiles.longitude,
      preferredCuisines: userProfiles.preferred_cuisines,
    })
    .from(userProfiles)
    .innerJoin(users, eq(users.id, userProfiles.user_id))
    .where(and(eq(users.id, principal.userId), eq(users.kind, "web")));
  if (!row)
    throw new ApiError("PROFILE_NOT_FOUND", 404, "Profile could not be found.");
  const { budgetPaise, ...profile } = row;
  return { ...profile, budget: budgetPaise / 100 };
}

export type PublicProfile = Awaited<ReturnType<typeof readProfile>>;

export async function editProfile(
  db: AuthDatabase,
  principal: SessionPrincipal,
  input: z.output<typeof profileInput>,
) {
  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ hash: users.password_hash, email: users.email })
        .from(users)
        .where(and(eq(users.id, principal.userId), eq(users.kind, "web")))
        .for("no key update");
      const [session] = await tx
        .select({ id: sessions.id })
        .from(sessions)
        .where(
          and(
            eq(sessions.id, principal.sessionId),
            eq(sessions.user_id, principal.userId),
            isNull(sessions.revoked_at),
            gt(sessions.expires_at, sql`statement_timestamp()`),
          ),
        )
        .for("update");
      if (!user || !session)
        throw new ApiError("UNAUTHENTICATED", 401, "Sign in to continue.");
      const current = await readProfile(tx, principal);
      if (input.email !== undefined && input.email !== user.email) {
        if (
          !input.currentPassword ||
          !(await verifyPassword(input.currentPassword, user.hash))
        ) {
          throw new ApiError(
            "REAUTH_REQUIRED",
            403,
            "Enter your current password to change your email.",
          );
        }
        await tx
          .update(users)
          .set({ email: input.email, updated_at: sql`statement_timestamp()` })
          .where(eq(users.id, principal.userId));
        await tx
          .update(sessions)
          .set({ revoked_at: sql`statement_timestamp()` })
          .where(
            and(
              eq(sessions.user_id, principal.userId),
              ne(sessions.id, principal.sessionId),
              isNull(sessions.revoked_at),
            ),
          );
      }
      const cityChanged =
        input.city !== undefined && input.city !== current.city;
      await tx
        .update(userProfiles)
        .set({
          name: input.name,
          city: input.city,
          diet: input.diet,
          allergens: input.allergens,
          budget_paise: input.budget,
          preferred_cuisines: input.preferredCuisines,
          address:
            input.address === undefined && cityChanged ? null : input.address,
          latitude:
            input.latitude === undefined && cityChanged ? null : input.latitude,
          longitude:
            input.longitude === undefined && cityChanged
              ? null
              : input.longitude,
          version: sql`${userProfiles.version} + 1`,
        })
        .where(eq(userProfiles.user_id, principal.userId));
      return readProfile(tx, principal);
    });
  } catch (error) {
    emailConflict(error);
  }
}
