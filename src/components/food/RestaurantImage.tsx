import { covers } from "@/lib/images/food-images";
import { FoodImage } from "./FoodImage";
export function RestaurantImage({
  cuisine,
  name,
  image,
}: {
  cuisine: string;
  name?: string;
  image?: string;
}) {
  return (
    <>
      <FoodImage
        name={name || covers[cuisine] || ""}
        image={image}
        sizes="(min-width:1280px) 380px, (min-width:640px) 45vw, 92vw"
      />
      <span className="absolute bottom-2 left-3 rounded-full bg-black/75 px-2 py-1 text-[11px] text-white">
        Cuisine inspiration
      </span>
    </>
  );
}
