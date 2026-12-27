"use client";
import Image from "next/image";
import { useState } from "react";
import { photo } from "@/lib/images/food-images";
export function FoodImage({
  name,
  image,
  sizes = "(max-width:640px) 85vw, 320px",
}: {
  name: string;
  image?: string;
  sizes?: string;
}) {
  const src = image ?? photo(name);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  return src && failed !== src ? (
    <Image
      fill
      src={src}
      alt=""
      sizes={sizes}
      onLoad={() => setLoaded(src)}
      className={"food-photo object-cover" + (loaded === src ? "" : " pending")}
      onError={() => setFailed(src)}
    />
  ) : (
    <Image
      src="/images/genie-chef.webp"
      fill
      sizes={sizes}
      alt="Genie illustration"
      className="object-contain bg-accent"
    />
  );
}
