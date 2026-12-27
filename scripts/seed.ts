import { drizzle } from "drizzle-orm/node-postgres";
import { ConfigurationError } from "../src/lib/errors";
import { seedCatalogue } from "./catalogue-db";
import { readCatalogue } from "./catalogue-source";
import { createMaintenancePool, parseTestFlag } from "./database-env";

async function main() {
  const args = process.argv.slice(2);
  const validateOnly = args.length === 1 && args[0] === "--validate";
  const test = !validateOnly && parseTestFlag(args, "db:seed");
  const catalogue = await readCatalogue();
  if (validateOnly) {
    console.info(
      `Validated ${catalogue.restaurants.length} restaurants and ${catalogue.dishes.length} dishes.`,
    );
    return;
  }

  const pool = createMaintenancePool(test ? "test" : "direct");
  try {
    await seedCatalogue(drizzle(pool), catalogue);
    console.info("Catalogue seed completed. Existing IDs were retained.");
  } finally {
    await pool.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(
    error instanceof ConfigurationError
      ? error.message
      : "Catalogue seed failed. Verify the v1 JSON files and, for a database seed, the direct target and migrations.",
  );
  process.exitCode = 1;
}
