import type { ReactNode } from "react";
import { diets } from "@/lib/validators/auth";
import { catalogueCities } from "@/lib/validators/catalogue";

export const fieldClass =
  "mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base font-normal focus-visible:outline-2 focus-visible:outline-ring";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}

export function CityField({ value }: { value?: string }) {
  return (
    <Field label="City">
      <select
        name="city"
        className={fieldClass}
        defaultValue={value ?? ""}
        required
      >
        <option value="" disabled>
          Select a city
        </option>
        {catalogueCities.map((city) => (
          <option key={city}>{city}</option>
        ))}
      </select>
    </Field>
  );
}

const dietLabels: Record<(typeof diets)[number], string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-vegetarian",
};

export function DietField({ value }: { value?: string }) {
  return (
    <Field label="Diet">
      <select
        name="diet"
        className={fieldClass}
        defaultValue={value ?? ""}
        required
      >
        <option value="" disabled>
          Select a diet
        </option>
        {diets.map((diet) => (
          <option key={diet} value={diet}>
            {dietLabels[diet]}
          </option>
        ))}
      </select>
    </Field>
  );
}
