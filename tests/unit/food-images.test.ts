import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { photo } from "@/lib/images/food-images";
test("every original menu variant maps to a local food asset", () => {
  const dishes = JSON.parse(
    readFileSync("data/twiggy_genie_v1/dishes.json", "utf8"),
  ) as { name: string }[];
  const paths = new Set(dishes.map((d) => photo(d.name)));
  expect(paths.has(null)).toBe(false);
  expect(paths.size).toBe(46);
  for (const path of paths) expect(existsSync("public" + path)).toBe(true);
});
test("unrecognized names cannot address filesystem or remote URLs", () => {
  expect(photo("../../images")).toBeNull();
  expect(photo("https://example.test")).toBeNull();
  expect(photo("Veg Dum Biryani (Large)")).toBe(
    "/images/food/veg-dum-biryani.webp",
  );
});
