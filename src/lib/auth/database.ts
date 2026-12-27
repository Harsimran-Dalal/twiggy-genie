import "server-only";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "@/lib/db/schema";

export type AuthDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;
