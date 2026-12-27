import aliases from "./restaurant-aliases.json";
export function restaurantDisplayName(id: string, originalName: string) {
  return (aliases as Record<string, string>)[id] ?? originalName;
}
