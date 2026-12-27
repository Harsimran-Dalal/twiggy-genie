import { covers, photo } from "@/lib/images/food-images";
export function restaurantImage<
  T extends { name: string; dish_id: string; rating: number },
>(dishes: T[], cuisine: string, allowCuisineFallback = false, position = 0) {
  const photographed = [...dishes]
    .filter((d) => photo(d.name))
    .sort((a, b) => b.rating - a.rating || a.dish_id.localeCompare(b.dish_id));
  const distinct = photographed.filter(
    (d, i) =>
      photographed.findIndex((other) => photo(other.name) === photo(d.name)) ===
      i,
  );
  const dish = distinct[position % distinct.length] ?? dishes[0] ?? null;
  return {
    representative_dish: dish,
    representative_image:
      (dish
        ? photo(dish.name)
        : allowCuisineFallback
          ? photo(covers[cuisine] ?? "")
          : null) ?? "/images/genie-chef.webp",
  };
}
