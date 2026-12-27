export function normalizeFood(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
const aliases: Record<string, string> = {
  dosai: "dosa",
  dosaah: "dosa",
  dosas: "dosa",
  दोसा: "dosa",
  डोसा: "dosa",
  biriyani: "biryani",
  biryanis: "biryani",
  बिरयानी: "biryani",
  noodles: "noodle",
  panir: "paneer",
  पनीर: "paneer",
  gulabjamun: "gulab jamun",
  chhole: "chole",
  bhatura: "bhature",
  brownies: "brownie",
  teas: "chai",
  tea: "chai",
  चाय: "chai",
  desserts: "dessert",
  sweets: "dessert",

  meetha: "dessert",
  मीठा: "dessert",
  teekha: "spicy",
  तीखा: "spicy",
  shakahari: "vegetarian",
  शाकाहारी: "vegetarian",
  eggs: "egg",
  pizzas: "pizza",
  idlis: "idli",
  vadās: "vada",
};
function tokens(value: string) {
  return normalizeFood(value)
    .split(" ")
    .filter(Boolean)
    .flatMap((t) => (aliases[t] ?? t).split(" "));
}
const dessertFamilies = [
  "rasmalai",
  "fruit custard",
  "peanut chikki",
  "gulab jamun",
  "chocolate brownie",
];
export const cuisines = [
  "South Indian",
  "North Indian",
  "Chinese",
  "Biryani",
  "Street Food",
  "Healthy",
  "Desserts",
  "Seafood",
] as const;
export const categories = [
  ["Biryani", "biryani"],
  ["Dosa", "dosa"],
  ["Paneer", "paneer"],
  ["Noodles", "noodles"],
  ["Desserts", "desserts"],
  ["Gulab Jamun", "gulab jamun"],
  ["Chole Bhature", "chole bhature"],
  ["Pani Puri", "pani puri"],
  ["Thali", "thali"],
  ["Idli", "idli"],
  ["Chicken", "chicken"],
  ["Chaat", "chaat"],
  ["Brownie", "brownie"],
  ["Paratha", "paratha"],
  ["Vada Pav", "vada pav"],
  ["Rice", "rice"],
  ["Rasmalai", "rasmalai"],
] as const;
export function isDessert(name: string) {
  return dessertFamilies.some((f) => normalizeFood(name).startsWith(f));
}
export function dishMatches(name: string, query: string) {
  const dish = tokens(name);
  return tokens(query).every((word) =>
    word === "dessert" ? isDessert(name) : dish.includes(word),
  );
}
export function foodText(value: string) {
  return tokens(value).join(" ");
}
export function exactCuisine(query: string) {
  const normalized = foodText(query);
  return cuisines.find((c) => foodText(c) === normalized);
}
export function isDishTerm(term: string) {
  if (!foodText(term)) return false;
  return (
    categories.some(([, q]) => dishMatches(q, term)) ||
    [
      "chai",
      "coffee",
      "pizza",
      "egg",
      "masala dosa",
      "veg dum biryani",
      "chettinad chicken",
      "medu vada",
      "hakka noodles",
      "fruit custard",
      "peanut chikki",
      "fish fry",
      "kadai paneer",
      "dal makhani",
    ].some((q) => foodText(q) === foodText(term))
  );
}
export function menuCategories(name: string) {
  return [
    ...categories
      .filter(([, q]) => dishMatches(name, q))
      .map(([label]) => label),
    ...["seafood", "tiffin", "grill"].filter((category) =>
      ({
        seafood: /\b(fish|crab|prawn)\b/,
        tiffin: /\b(dosa|idli|vada|upma)\b/,
        grill: /\b(grilled|tikka)\b/,
      })[category]?.test(normalizeFood(name)),
    ),
  ];
}
