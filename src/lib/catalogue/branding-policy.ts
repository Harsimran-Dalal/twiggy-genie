import {
  dishMatches,
  isDessert,
  menuCategories,
  normalizeFood,
} from "./food-taxonomy";
export type SourceRestaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  is_open: boolean;
};
export type SourceDish = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  allergens: string[];
  price: number;
  prep_minutes: number;
};
const promises: [RegExp, string, (dish: SourceDish) => boolean][] = [
  [/\bdosa\b/, "dosa", (d) => dishMatches(d.name, "dosa")],
  [/\bbiryani\b/, "biryani", (d) => dishMatches(d.name, "biryani")],
  [/\bpizza\b/, "pizza", (d) => dishMatches(d.name, "pizza")],
  [
    /\bchaat\b/,
    "chaat",
    (d) =>
      menuCategories(d.name).includes("Chaat") ||
      /\b(?:pani|bhel) puri\b/.test(normalizeFood(d.name)),
  ],
  [
    /\bsweet(?:s)?\b|\bmithai\b|\bdessert(?:s)?\b/,
    "dessert",
    (d) => isDessert(d.name),
  ],
  [/\btiffin\b/, "tiffin", (d) => menuCategories(d.name).includes("tiffin")],
  [
    /\bgrill\b/,
    "grilled food",
    (d) => menuCategories(d.name).includes("grill"),
  ],
];
export function unsupportedClaims(name: string, menu: SourceDish[]) {
  return promises
    .filter(
      ([term, , matches]) =>
        term.test(normalizeFood(name)) && !menu.some(matches),
    )
    .map(([, label]) => label);
}
const names: Record<string, string[]> = {
  "South Indian": [
    "The Dosa House",
    "Southern Tiffins",
    "Udupi Kitchen",
    "The Idli House",
    "Southern Spice Kitchen",
    "Coconut & Curry",
  ],
  "North Indian": [
    "Masala Courtyard",
    "Desi Handi",
    "The Curry Kitchen",
    "Royal Indian Kitchen",
    "Masala Table",
    "Delhi Handi",
  ],
  Desserts: [
    "Sugar & Spoon",
    "The Dessert Room",
    "Mithai Mahal",
    "Sweet Symphony",
    "Brownie Bliss",
    "Meetha Junction",
  ],
  Chinese: [
    "Wok Stories",
    "The Noodle House",
    "Dragon Bowl",
    "The Wok Kitchen",
    "Chilli & Wok",
    "Wok Courtyard",
  ],
  "Street Food": [
    "Gully Bites",
    "Street Spice",
    "The Snack Adda",
    "Chatpata Junction",
    "Chaat Chowk",
    "Street Plate",
  ],
  Biryani: [
    "Dum & Rice",
    "Biryani Darbar",
    "The Handi Kitchen",
    "Royal Dum House",
    "The Dum Table",
    "Handi & Rice",
  ],
  Healthy: [
    "Grain & Greens",
    "Millet Kitchen",
    "The Bowl Table",
    "Quinoa Corner",
    "The Salad Kitchen",
    "Fresh Bowl",
  ],
  Seafood: [
    "The Coastal Table",
    "Coast & Curry",
    "The Prawn Kitchen",
    "Coastal Catch",
    "Coastal Handi",
    "The Coastal Spoon",
  ],
};
export function proposeAliases(
  restaurants: SourceRestaurant[],
  menus: Map<string, SourceDish[]>,
) {
  const taken = new Set(
    restaurants.map((r) => r.city + "|" + normalizeFood(r.name)),
  );
  const aliases: Record<string, string> = {};
  for (const r of [...restaurants].sort((a, b) => a.id.localeCompare(b.id))) {
    const menu = menus.get(r.id) ?? [];
    if (!unsupportedClaims(r.name, menu).length) continue;
    const alias =
      (names[r.cuisine] ?? []).find(
        (candidate) =>
          !taken.has(r.city + "|" + normalizeFood(candidate)) &&
          !unsupportedClaims(candidate, menu).length,
      ) ?? `${r.cuisine} Kitchen ${r.id.slice(1)}`;
    aliases[r.id] = alias;
    taken.add(r.city + "|" + normalizeFood(alias));
  }
  return aliases;
}
