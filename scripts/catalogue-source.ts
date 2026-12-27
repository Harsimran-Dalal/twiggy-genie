import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseCatalogue } from "../src/lib/validators/catalogue";

const directory = join("data", "twiggy_genie_v1");

export async function readDatasetJson(fileName: string): Promise<unknown> {
  return JSON.parse(await readFile(join(directory, fileName), "utf8"));
}

export async function readCatalogue() {
  const [restaurants, dishes] = await Promise.all([
    readDatasetJson("restaurants.json"),
    readDatasetJson("dishes.json"),
  ]);
  return parseCatalogue(restaurants, dishes);
}
