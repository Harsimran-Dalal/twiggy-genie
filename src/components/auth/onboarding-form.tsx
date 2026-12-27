"use client";

import { Crosshair } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CityField, Field, fieldClass } from "@/components/auth/form-fields";
import { submitJson } from "@/components/auth/submit";
import type { PublicProfile } from "@/lib/auth/accounts";

const cityCenter: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};

export function OnboardingForm({ profile }: { profile: PublicProfile }) {
  const router = useRouter();
  const [coordinates, setCoordinates] = useState([
    String(profile.latitude ?? ""),
    String(profile.longitude ?? ""),
  ]);
  const [working, setWorking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function locate() {
    if (!navigator.geolocation)
      return setError(
        "Location is unavailable in this browser. Enter coordinates or use your city center.",
      );
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoordinates([String(coords.latitude), String(coords.longitude)]);
        setNotice(
          "Coordinates filled in. Check your delivery city before saving.",
        );
        setLocating(false);
      },
      () => {
        setError(
          "Location access failed. Enter coordinates or use your city center.",
        );
        setLocating(false);
      },
      { timeout: 8000 },
    );
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const data = new FormData(event.currentTarget);
    const city = String(data.get("city"));
    const address = String(data.get("address") ?? "").trim();
    const [lat, lng] = coordinates;
    if (!address || !lat.trim() || !lng.trim())
      return setError("Enter a delivery address and both coordinates.");
    setWorking(true);
    setError("");
    try {
      await submitJson("/api/profile", "PATCH", {
        city,
        address,
        latitude: Number(lat),
        longitude: Number(lng),
      });
      router.replace("/genie");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save your delivery location.",
      );
      setWorking(false);
    }
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <CityField value={profile.city} />
      <Field label="Delivery address">
        <textarea
          name="address"
          className={fieldClass}
          defaultValue={profile.address ?? ""}
          maxLength={500}
          required
          autoComplete="street-address"
          rows={3}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Latitude">
          <input
            className={fieldClass}
            type="number"
            min="-90"
            max="90"
            step="any"
            value={coordinates[0]}
            onChange={(event) =>
              setCoordinates([event.target.value, coordinates[1]])
            }
          />
        </Field>
        <Field label="Longitude">
          <input
            className={fieldClass}
            type="number"
            min="-180"
            max="180"
            step="any"
            value={coordinates[1]}
            onChange={(event) =>
              setCoordinates([coordinates[0], event.target.value])
            }
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={locate}
          disabled={locating}
        >
          <Crosshair size={16} aria-hidden />
          {locating ? "Locating…" : "Use my location"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={locating}
          onClick={(event) => {
            const city = String(
              new FormData(event.currentTarget.form!).get("city"),
            );
            const point = cityCenter[city];
            if (!point) return;
            setError("");
            setCoordinates(point.map(String));
            setNotice(
              "City center selected. Delivery estimates will use this approximate location.",
            );
          }}
        >
          Use city center
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={working}>
          {working ? "Saving…" : "Save and open Genie"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/profile">My profile</Link>
        </Button>
      </div>
    </form>
  );
}
