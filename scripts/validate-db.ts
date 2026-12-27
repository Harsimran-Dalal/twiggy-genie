import { drizzle } from "drizzle-orm/node-postgres";
import { ConfigurationError } from "../src/lib/errors";
import {
  CatalogueValidationError,
  validateDatabaseCatalogue,
} from "./catalogue-db";
import { readCatalogue } from "./catalogue-source";
import { createMaintenancePool, parseTestFlag } from "./database-env";

try {
  const test = parseTestFlag(process.argv.slice(2), "db:validate");
  const expected = await readCatalogue();
  const pool = createMaintenancePool(test ? "test" : "runtime");
  try {
    console.info(await validateDatabaseCatalogue(drizzle(pool), expected));
  } finally {
    await pool.end();
  }
} catch (error) {
  console.error(
    error instanceof ConfigurationError ||
      error instanceof CatalogueValidationError
      ? error.message
      : "Database validation failed. Verify database access, migrations, and the extracted v1 JSON files.",
  );
  process.exitCode = 1;
}
