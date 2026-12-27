const families = new Set([
  "mysore masala dosa",
  "chettinad chicken",
  "rava upma",
  "idli sambar",
  "medu vada",
  "masala dosa",
  "lemon rice",
  "veg manchurian",
  "kung pao chicken",
  "chilli paneer",
  "schezwan fried rice",
  "egg fried rice",
  "veg hakka noodles",
  "paneer biryani",
  "egg biryani",
  "veg dum biryani",
  "mutton biryani",
  "hyderabadi chicken biryani",
  "pav bhaji",
  "vada pav",
  "pani puri",
  "dabeli",
  "bhel puri",
  "chicken kathi roll",
  "sprouts chaat",
  "paneer tikka salad",
  "millet khichdi",
  "grilled chicken bowl",
  "quinoa salad",
  "rasmalai",
  "fruit custard",
  "peanut chikki",
  "gulab jamun",
  "chocolate brownie",
  "jeera rice",
  "chole bhature",
  "dal makhani",
  "aloo paratha",
  "rogan josh",
  "butter chicken",
  "paneer butter masala",
  "kadai paneer",
  "veg thali",
  "fish fry",
  "crab masala",
  "prawn curry",
  "vegetable chinese feast",
  "indian sweets assortment",
]);
export function family(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/(?:\s*\((?:regular|special|small|large|combo|coastal)\))+$/i, "");
}
export function photo(name: string) {
  const key = family(name);
  return families.has(key)
    ? "/images/food/" + key.replaceAll(" ", "-") + ".webp"
    : null;
}
export const covers: Record<string, string> = {
  "South Indian": "Masala Dosa",
  Chinese: "Vegetable Chinese Feast",
  "North Indian": "Veg Thali",
  Healthy: "Quinoa Salad",
  "Street Food": "Pani Puri",
  Desserts: "Indian sweets assortment",
  Seafood: "Prawn Curry",
  Biryani: "Veg Dum Biryani",
};
