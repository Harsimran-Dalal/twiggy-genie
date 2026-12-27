"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { PublicProfile } from "@/lib/auth/accounts";
import { catalogueAllergens } from "@/lib/validators/catalogue";
import { Button } from "@/components/ui/button";
import { CityField, Field, fieldClass } from "./form-fields";
import { submitJson } from "./submit";

export function ProfileForm({
  profile,
  preferences = false,
}: {
  profile: PublicProfile;
  preferences?: boolean;
}) {
  const [budget, setBudget] = useState(String(profile.budget));
  const router = useRouter();
  const [pending, setPending] = useState<"save" | "logout" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const number = (key: string) =>
      text(key) === "" ? null : Number(text(key));
    const currentPassword = String(data.get("currentPassword") ?? "");
    setPending("save");
    setNotice("");
    setError("");
    try {
      await submitJson("/api/profile", "PATCH", {
        ...(!preferences && {
          name: text("name"),
          email: text("email"),
          city: text("city"),
          address: text("address") || null,
          latitude: number("latitude"),
          longitude: number("longitude"),
        }),
        diet: text("diet"),
        budget: number("budget"),
        allergens: data.getAll("allergens"),
        preferredCuisines: text("cuisines")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        ...(currentPassword && { currentPassword }),
      });
      const password = form.elements.namedItem("currentPassword");
      if (password instanceof HTMLInputElement) password.value = "";
      setNotice("Profile saved.");
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Please try again.",
      );
    } finally {
      setPending(null);
    }
  }

  async function logout() {
    if (pending) return;
    setPending("logout");
    setNotice("");
    setError("");
    try {
      await submitJson("/api/auth/logout", "POST");
      router.replace("/login");
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Please try again.",
      );
      setPending(null);
    }
  }

  return (
    <form
      method="post"
      action="/api/profile"
      onSubmit={save}
      className="grid gap-5"
    >
      {!preferences && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input
                name="name"
                className={fieldClass}
                defaultValue={profile.name ?? ""}
                autoComplete="name"
                maxLength={100}
                required
              />
            </Field>
            <Field label="Email">
              <input
                name="email"
                type="email"
                className={fieldClass}
                defaultValue={profile.email ?? ""}
                autoComplete="email"
                maxLength={254}
                required
              />
            </Field>
          </div>
          <Field label="Current password (to change your email)">
            <input
              name="currentPassword"
              type="password"
              className={fieldClass}
              autoComplete="current-password"
              maxLength={128}
            />
          </Field>
          <Field label="Delivery address">
            <textarea
              name="address"
              className={fieldClass}
              rows={2}
              defaultValue={profile.address ?? ""}
              autoComplete="street-address"
              maxLength={500}
            />
          </Field>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {!preferences && <CityField value={profile.city} />}
        <fieldset className="choices">
          <legend>Diet</legend>
          {(["veg", "jain", "eggetarian", "nonveg"] as const).map((d) => (
            <label key={d}>
              <input
                type="radio"
                name="diet"
                value={d}
                defaultChecked={profile.diet === d}
                required
              />
              {d}
            </label>
          ))}
        </fieldset>
        {!preferences && (
          <>
            <Field label="Latitude">
              <input
                name="latitude"
                type="number"
                step="any"
                min={-90}
                max={90}
                className={fieldClass}
                defaultValue={profile.latitude ?? ""}
              />
            </Field>
            <Field label="Longitude">
              <input
                name="longitude"
                type="number"
                step="any"
                min={-180}
                max={180}
                className={fieldClass}
                defaultValue={profile.longitude ?? ""}
              />
            </Field>
          </>
        )}
        <div>
          <Field label="Default budget (INR)">
            <input
              name="budget"
              type="number"
              step=".01"
              min={0}
              max={21474836.47}
              className={fieldClass}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              required
            />
          </Field>
          <input
            type="range"
            min={0}
            max={Math.max(3000, Number(budget) || 0)}
            step={25}
            aria-label="Adjust spending limit"
            className="mt-4 w-full accent-primary"
            value={budget || 0}
            onChange={(e) => setBudget(e.target.value)}
          />
        </div>
        <Field label="Preferred cuisines (comma-separated)">
          <input
            name="cuisines"
            className={fieldClass}
            defaultValue={profile.preferredCuisines.join(", ")}
            maxLength={622}
          />
        </Field>
      </div>
      <fieldset className="choices rounded-lg border border-border px-4 py-3">
        <legend className="px-1 text-sm font-semibold">
          Allergens to avoid
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {catalogueAllergens.map((allergen) => (
            <label
              key={allergen}
              className="flex min-h-8 items-center gap-2 text-sm capitalize"
            >
              <input
                type="checkbox"
                name="allergens"
                value={allergen}
                defaultChecked={profile.allergens.includes(allergen)}
                className="size-4 accent-primary"
              />
              {allergen.replaceAll("_", " ")}
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-primary">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending !== null}>
          {pending === "save" ? "Saving…" : "Save profile"}
        </Button>
        {!preferences && (
          <Button
            type="button"
            variant="outline"
            disabled={pending !== null}
            onClick={logout}
          >
            {pending === "logout" ? "Signing out…" : "Sign out"}
          </Button>
        )}
      </div>
    </form>
  );
}
