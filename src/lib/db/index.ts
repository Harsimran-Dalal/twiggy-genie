import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ConfigurationError } from "@/lib/errors";
import { log } from "@/lib/logger";
import { postgresUrl } from "@/lib/validators/env";
import { runtimePostgresConnection } from "./connection-string";
import * as schema from "./schema";

let database: NodePgDatabase<typeof schema> | undefined;

export function getDatabase() {
  if (!database) {
    const connection = postgresUrl.safeParse(process.env.DATABASE_URL);
    if (!connection.success) throw new ConfigurationError(["DATABASE_URL"]);
    const pool = new Pool({
      connectionString: runtimePostgresConnection(
        connection.data,
        process.env.VERCEL === "1",
      ),
      max: 5,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 5_000,
    });
    pool.on("error", () => log("error", "database.idle_client_error"));
    if (process.env.VERCEL === "1") attachDatabasePool(pool);
    database = drizzle(pool, { schema });
  }
  return database;
}
