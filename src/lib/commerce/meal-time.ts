const kolkataHour = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  hourCycle: "h23",
});
export const mealWindows = {
  breakfast: {
    title: "Breakfast picks",
    cuisines: ["South Indian", "Healthy"],
    dish: /\b(dosa|idli|upma|paratha|vada)\b/i,
  },
  lunch: {
    title: "Lunch picks",
    cuisines: ["North Indian", "Healthy"],
    dish: /\b(thali|khichdi|rice|bowl|paratha)\b/i,
  },
  snack: {
    title: "Snack picks",
    cuisines: ["Street Food", "Desserts"],
    dish: /\b(chaat|puri|bhaji|pav|dabeli|roll|brownie|jamun)\b/i,
  },
  dinner: {
    title: "Dinner picks",
    cuisines: ["Biryani", "North Indian", "Chinese", "Seafood"],
    dish: /\b(biryani|paneer|noodles|chicken|thali|curry|fish)\b/i,
  },
};
export function mealWindow(now = new Date()) {
  const hour = Number(kolkataHour.format(now));
  return hour >= 5 && hour < 11
    ? "breakfast"
    : hour < 15 && hour >= 11
      ? "lunch"
      : hour >= 15 && hour < 18
        ? "snack"
        : "dinner";
}
