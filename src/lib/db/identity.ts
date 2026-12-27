import { sql } from "drizzle-orm";
import {
  check,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { instant } from "./columns";

export const userKind = pgEnum("user_kind", ["web", "evaluation"]);
export const profileDiet = pgEnum("profile_diet", [
  "veg",
  "jain",
  "eggetarian",
  "nonveg",
]);
export const tokenScope = pgEnum("api_token_scope", ["evaluation", "genie"]);

export const users = pgTable(
  "users",
  {
    id: uuid().defaultRandom().primaryKey(),
    kind: userKind().notNull().default("web"),
    email: text(),
    password_hash: text(),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("users_email_lower_key").on(sql`lower(${table.email})`),
    check(
      "users_credentials_match_kind",
      sql`(${table.kind} = 'web' AND length(trim(${table.email})) > 0 AND length(${table.password_hash}) > 0
        AND ${table.email} IS NOT NULL AND ${table.password_hash} IS NOT NULL)
        OR (${table.kind} = 'evaluation' AND ${table.email} IS NULL AND ${table.password_hash} IS NULL)`,
    ),
  ],
);

export const userProfiles = pgTable(
  "user_profiles",
  {
    user_id: uuid()
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text(),
    city: text().notNull(),
    diet: profileDiet().notNull(),
    allergens: text()
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    budget_paise: integer().notNull(),
    address: text(),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    preferred_cuisines: text()
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    version: integer().notNull().default(1),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    check("user_profiles_nonnegative_budget", sql`${table.budget_paise} >= 0`),
    check("user_profiles_positive_version", sql`${table.version} > 0`),
    check(
      "user_profiles_valid_coordinates",
      sql`(${table.latitude} IS NULL AND ${table.longitude} IS NULL) OR
        (${table.latitude} IS NOT NULL AND ${table.longitude} IS NOT NULL
          AND ${table.latitude} BETWEEN -90 AND 90 AND ${table.longitude} BETWEEN -180 AND 180)`,
    ),
    check(
      "user_profiles_supported_allergens",
      sql`${table.allergens} <@ ARRAY['gluten', 'tree_nut', 'peanut', 'soy', 'dairy', 'egg', 'shellfish']::text[]
        AND array_position(${table.allergens}, NULL) IS NULL`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token_digest: text().notNull().unique(),
    created_at: instant().defaultNow().notNull(),
    expires_at: instant().notNull(),
    revoked_at: instant(),
  },
  (table) => [
    index("sessions_user_idx").on(table.user_id),
    index("sessions_expires_idx").on(table.expires_at),
    check(
      "sessions_expiry_after_creation",
      sql`${table.expires_at} > ${table.created_at}`,
    ),
  ],
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: tokenScope().notNull(),
    token_digest: text().notNull().unique(),
    created_at: instant().defaultNow().notNull(),
    expires_at: instant().notNull(),
    revoked_at: instant(),
  },
  (table) => [
    index("api_tokens_user_idx").on(table.user_id),
    index("api_tokens_expires_idx").on(table.expires_at),
    check(
      "api_tokens_expiry_after_creation",
      sql`${table.expires_at} > ${table.created_at}`,
    ),
  ],
);

export const authRateLimits = pgTable(
  "auth_rate_limits",
  {
    key: text().primaryKey(),
    hits: integer().notNull(),
    expires_at: instant().notNull(),
  },
  (table) => [
    index("auth_rate_limits_expiry_idx").on(table.expires_at),
    check("auth_rate_limits_positive_hits", sql`${table.hits} > 0`),
  ],
);
