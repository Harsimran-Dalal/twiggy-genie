import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  proposeAliases,
  unsupportedClaims,
  type SourceDish,
  type SourceRestaurant,
} from "../src/lib/catalogue/branding-policy";
import {
  dishMatches,
  isDessert,
  menuCategories,
  normalizeFood,
} from "../src/lib/catalogue/food-taxonomy";
import { restaurantImage } from "../src/lib/catalogue/restaurant-images";
import { covers, family, photo } from "../src/lib/images/food-images";
import { defaultLocations } from "../src/lib/catalogue/city-centres";
import { deliveryEstimate, defaultSpeedKmh } from "../src/lib/commerce/eta";
import { catalogueAllergens } from "../src/lib/validators/catalogue";
const root = "data/twiggy_genie_v1";
const raw = (name: string) => readFileSync(root + "/" + name + ".json", "utf8");
const restaurants = JSON.parse(raw("restaurants")) as (SourceRestaurant & {
  lat: number;
  lng: number;
  rating: number;
})[];
const dishes = JSON.parse(raw("dishes")) as (SourceDish & {
  rating: number;
  spice_level: number;
})[];
const menus = new Map(
  restaurants.map((r) => [
    r.id,
    dishes.filter((d) => d.restaurant_id === r.id),
  ]),
);
const aliasFile = "src/lib/catalogue/restaurant-aliases.json";
const proposals = proposeAliases(restaurants, menus);
if (process.argv.includes("--refresh-aliases")) {
  // Reserve existing aliases so dataset additions cannot rename prior restaurants.
  const existing = JSON.parse(readFileSync(aliasFile, "utf8"));
  writeFileSync(
    aliasFile,
    JSON.stringify({ ...proposals, ...existing }, null, 2) + "\n",
  );
}
const aliases = JSON.parse(readFileSync(aliasFile, "utf8")) as Record<
  string,
  string
>;
const cities = [...new Set(restaurants.map((r) => r.city))].sort();
const families = [...new Set(dishes.map((d) => family(d.name)))].sort();
const catalogueAudit = restaurants.map((r) => {
  const menu = menus.get(r.id)!;
  const dishFamilies = [...new Set(menu.map((d) => family(d.name)))].sort();
  const unsupported = unsupportedClaims(r.name, menu);
  const displayName = aliases[r.id] ?? r.name;
  const image = restaurantImage(
    menu.map((d) => ({ ...d, dish_id: d.id })),
    r.cuisine,
  );
  // Prior generic covers only appeared when no representative dish was selected.
  const legacyCover = covers[r.cuisine];
  const fallbackWasOnMenu = menu.some(
    (d) => photo(d.name) === photo(legacyCover ?? ""),
  );
  const genericWasCuisineAppropriate =
    (r.cuisine === "Desserts" && menu.every((d) => isDessert(d.name))) ||
    (r.cuisine === "Chinese" &&
      dishFamilies.some((f) => dishMatches(f, "noodles")));
  const priorFallbackMismatch =
    !!legacyCover && !fallbackWasOnMenu && !genericWasCuisineAppropriate;
  const centre = defaultLocations[r.city as keyof typeof defaultLocations];
  const estimates = menu.map((d) =>
    centre
      ? deliveryEstimate(
          r,
          { latitude: centre[0], longitude: centre[1] },
          d.prep_minutes,
          defaultSpeedKmh,
        ).eta_minutes
      : null,
  );
  const categoryCounts = Object.fromEntries(
    [...new Set(menu.flatMap((d) => menuCategories(d.name)))]
      .sort()
      .map((category) => [
        category,
        menu.filter((d) => menuCategories(d.name).includes(category)).length,
      ]),
  );
  const core: Record<string, (name: string) => boolean> = {
    "South Indian": (n) => menuCategories(n).includes("tiffin"),
    "North Indian": (n) =>
      /\b(?:makhani|bhature|paratha|paneer|rogan)\b/.test(n),
    Chinese: (n) => /\b(?:noodles|manchurian|fried rice|kung pao)\b/.test(n),
    Biryani: (n) => dishMatches(n, "biryani"),
    "Street Food": (n) => /\b(?:puri|vada pav|pav bhaji|dabeli|roll)\b/.test(n),
    Healthy: (n) => /\b(?:salad|khichdi|bowl|quinoa|sprouts)\b/.test(n),
    Desserts: isDessert,
    Seafood: (n) => menuCategories(n).includes("seafood"),
  };
  return {
    id: r.id,
    originalName: r.name,
    displayName,
    city: r.city,
    cuisine: r.cuisine,
    availability: r.is_open,
    dishCount: menu.length,
    dishes: menu.map((d) => ({
      id: d.id,
      name: d.name,
      price: d.price,
      prepMinutes: d.prep_minutes,
      cityCentreEtaMinutes: estimates[menu.indexOf(d)],
      diet: d.veg_type,
      jain: d.jain_friendly,
      allergens: d.allergens,
    })),
    dishFamilies,
    categoryCounts,
    dominantCategories: Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3),
    diets: [...new Set(menu.map((d) => d.veg_type))],
    unsupported,
    remainingNameClaims: unsupportedClaims(displayName, menu),
    reason: unsupported.length
      ? "Original name suggests " +
        unsupported.join(", ") +
        "; no matching menu item. Alias reflects declared cuisine and menu."
      : "No unsupported food-specific claim detected.",
    legacyCover,
    priorFallbackMismatch,
    representativeDish: image.representative_dish?.name ?? null,
    representativeImage: image.representative_image,
    checks: {
      identity: menu.every((d) => d.restaurant_id === r.id),
      cuisine: menu.some((d) => core[r.cuisine]?.(d.name.toLowerCase())),
      priceAndPreparation: menu.every(
        (d) =>
          Number.isFinite(d.price) &&
          d.price >= 0 &&
          Number.isInteger(d.prep_minutes) &&
          d.prep_minutes >= 0,
      ),
      etaInputs:
        Number.isFinite(r.lat) &&
        Number.isFinite(r.lng) &&
        estimates.every(
          (eta, index) =>
            eta !== null &&
            Number.isInteger(eta) &&
            eta >= menu[index].prep_minutes,
        ),
      diet: menu.every(
        (d) =>
          ["veg", "egg", "nonveg"].includes(d.veg_type) &&
          (!d.jain_friendly || d.veg_type === "veg") &&
          d.allergens.every((a) => catalogueAllergens.some((c) => c === a)),
      ),
      image:
        !!image.representative_dish &&
        existsSync("public" + image.representative_image) &&
        image.representative_image === photo(image.representative_dish.name),
    },
  };
});
const normalizeReference = (text: string) =>
  new Set(
    text
      .normalize("NFKC")
      .toLowerCase()
      .match(/[a-z]+/g) ?? [],
  );
const searchAudit = cities.flatMap((city) =>
  families.map((term) => {
    const available = restaurants.filter((r) => r.city === city && r.is_open);
    const words = [...normalizeReference(term)];
    const expected = available
      .filter((r) =>
        menus.get(r.id)!.some((d) => {
          const actual = normalizeReference(family(d.name));
          return words.every((w) => actual.has(w));
        }),
      )
      .map((r) => r.id);
    const after = available
      .filter((r) => menus.get(r.id)!.some((d) => dishMatches(d.name, term)))
      .map((r) => r.id);
    const before = available
      .filter((r) =>
        menus
          .get(r.id)!
          .some((d) =>
            (d.name + " " + r.name + " " + r.cuisine)
              .toLowerCase()
              .includes(term),
          ),
      )
      .map((r) => r.id);
    return {
      city,
      term,
      before,
      after,
      expected,
      beforeFalsePositives: before.filter((id) => !expected.includes(id)),
      beforeFalseNegatives: expected.filter((id) => !before.includes(id)),
      falsePositives: after.filter((id) => !expected.includes(id)),
      falseNegatives: expected.filter((id) => !after.includes(id)),
    };
  }),
);
const missingImages = families.filter((f) => {
  const image = photo(f);
  return !image || !existsSync("public" + image);
});
const stats = {
  restaurants: restaurants.length,
  dishes: dishes.length,
  cities: cities.length,
  families: families.length,
  misleading: catalogueAudit.filter((r) => r.unsupported.length).length,
  aliases: Object.keys(aliases).length,
  priorFallbackMismatches: catalogueAudit.filter((r) => r.priorFallbackMismatch)
    .length,
  imageMismatches: catalogueAudit.filter((r) => !r.checks.image).length,
  searchCases: searchAudit.length,
  beforeFalsePositives: searchAudit.reduce(
    (sum, r) => sum + r.beforeFalsePositives.length,
    0,
  ),
  beforeFalseNegatives: searchAudit.reduce(
    (sum, r) => sum + r.beforeFalseNegatives.length,
    0,
  ),
  falsePositives: searchAudit.reduce(
    (sum, r) => sum + r.falsePositives.length,
    0,
  ),
  falseNegatives: searchAudit.reduce(
    (sum, r) => sum + r.falseNegatives.length,
    0,
  ),
};
const distinct =
  new Set(
    catalogueAudit.map((r) => r.city + "|" + normalizeFood(r.displayName)),
  ).size === restaurants.length;
const sourceHashes = Object.fromEntries(
  [
    "restaurants.json",
    "dishes.json",
    "intents.json",
    "restaurants.csv",
    "dishes.csv",
  ].map((name) => [
    name,
    createHash("sha256")
      .update(readFileSync(root + "/" + name))
      .digest("hex"),
  ]),
);
mkdirSync("reports", { recursive: true });
writeFileSync(
  "reports/catalogue-audit.json",
  JSON.stringify(
    { stats, sourceHashes, catalogueAudit, searchAudit, missingImages },
    null,
    2,
  ) + "\n",
);
const dosa = searchAudit.find(
  (r) => r.city === "Bengaluru" && r.term === "masala dosa",
);
const broad = restaurants
  .filter((r) => r.city === "Bengaluru" && r.is_open)
  .map((r) => ({
    id: r.id,
    count: menus.get(r.id)!.filter((d) => dishMatches(d.name, "dosa")).length,
    legacyHit: /dosa/i.test(r.name),
  }));
const lines = [
  "# Catalogue integrity audit",
  "",
  `Audited ${stats.restaurants} restaurants, ${stats.dishes} dishes and ${stats.families} dish families across ${stats.cities} cities.`,
  `Flagged ${stats.misleading} original names. The alias file contains ${stats.aliases} corrections.`,
  `The former generic cover would lack menu or cuisine support at ${stats.priorFallbackMismatches} restaurants. Current representative image mismatches total ${stats.imageMismatches}.`,
  `Across ${stats.searchCases} family and city pairs the old text concatenation had ${stats.beforeFalsePositives} false positives and ${stats.beforeFalseNegatives} false negatives. The corrected matcher had ${stats.falsePositives} false positives and ${stats.falseNegatives} false negatives.`,
  "",
  "The offline audit assumes open restaurants, no diet restrictions and an unlimited price and delivery window. It calculates illustrative ETAs at the competition city-centre coordinates and the default travel speed. Actual delivery depends on the customer's location and is checked separately through commerce.",
  "",
  `Bengaluru dosa previously matched ${broad
    .filter((x) => x.count || x.legacyHit)
    .map((x) => x.id)
    .join(", ")}. Correct matches are ${broad
    .filter((x) => x.count)
    .map((x) => x.id + " (" + x.count + " dishes)")
    .join(", ")}.`,
  `For the narrower Masala Dosa query the eligible restaurants are ${dosa?.after.join(", ")}.`,
  "",
  "| ID | City | Cuisine | Canonical name | Display name | Representative dish | Reason |",
  "|---|---|---|---|---|---|---|",
  ...catalogueAudit.map(
    (r) =>
      `| ${r.id} | ${r.city} | ${r.cuisine} | ${r.originalName} | ${r.displayName} | ${r.representativeDish} | ${r.reason} |`,
  ),
];
writeFileSync("reports/catalogue-audit.md", lines.join("\n") + "\n");
console.log(stats);
if (
  !distinct ||
  new Set(restaurants.map((r) => r.id)).size !== restaurants.length ||
  new Set(dishes.map((d) => d.id)).size !== dishes.length ||
  catalogueAudit.some(
    (r) =>
      r.remainingNameClaims.length || Object.values(r.checks).some((v) => !v),
  ) ||
  dishes.some((d) => !menus.has(d.restaurant_id)) ||
  missingImages.length ||
  stats.falsePositives ||
  stats.falseNegatives
)
  process.exitCode = 1;
