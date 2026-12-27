import { z } from "zod";
import { ConfigurationError } from "@/lib/errors";

type Coordinates = { latitude: number; longitude: number };
export const defaultSpeedKmh = 20;

export function speedFromEnvironment() {
  const result = z.coerce
    .number()
    .min(5)
    .max(80)
    .safeParse(process.env.DELIVERY_SPEED_KMH ?? defaultSpeedKmh);
  if (!result.success)
    throw new ConfigurationError([
      "DELIVERY_SPEED_KMH must be between 5 and 80",
    ]);
  return result.data;
}

export function haversineKm(from: Coordinates, to: Coordinates) {
  const radians = Math.PI / 180;
  const latitudeDelta = (to.latitude - from.latitude) * radians;
  const longitudeDelta = (to.longitude - from.longitude) * radians;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(from.latitude * radians) *
      Math.cos(to.latitude * radians) *
      Math.sin(longitudeDelta / 2) ** 2;
  return (
    2 * 6371.0088 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, haversine))))
  );
}

export function deliveryEstimate(
  restaurant: { lat: number; lng: number },
  customer: { latitude: number | null; longitude: number | null },
  prepMinutes: number,
  speedKmh: number,
) {
  if (customer.latitude === null || customer.longitude === null)
    return { distance_km: null, eta_minutes: null };
  const distanceKm = haversineKm(
    { latitude: restaurant.lat, longitude: restaurant.lng },
    { latitude: customer.latitude, longitude: customer.longitude },
  );
  return {
    distance_km: Math.round(distanceKm * 100) / 100,
    eta_minutes: prepMinutes + Math.ceil((distanceKm / speedKmh) * 60),
  };
}
