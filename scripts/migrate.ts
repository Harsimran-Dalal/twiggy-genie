import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createMaintenancePool, parseTestFlag } from "./database-env";
import { ConfigurationError } from "../src/lib/errors";

try {
  const test = parseTestFlag(process.argv.slice(2), "db:migrate");
  const pool = createMaintenancePool(test ? "test" : "direct");
  try {
    await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
    console.info("Database migrations applied.");
  } finally {
    await pool.end();
  }
} catch (error) {
  console.error(
    error instanceof ConfigurationError
      ? error.message
      : "Database migration failed. Verify direct PostgreSQL access and migration state.",
  );
  process.exitCode = 1;
}
