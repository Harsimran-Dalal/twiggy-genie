"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CityField, DietField, Field, fieldClass } from "./form-fields";
import { submitJson } from "./submit";

export function AccountForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const registering = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setError("");
    try {
      await submitJson(`/api/auth/${mode}`, "POST", data);
      router.replace(registering ? "/onboarding" : "/genie");
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Please try again.",
      );
      setPending(false);
    }
  }

  return (
    <>
      <form
        method="post"
        action={`/api/auth/${mode}`}
        className="grid gap-4"
        onSubmit={submit}
      >
        {registering && (
          <Field label="Name">
            <input
              className={fieldClass}
              name="name"
              autoComplete="name"
              maxLength={100}
              required
            />
          </Field>
        )}
        <Field label="Email">
          <input
            className={fieldClass}
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
          />
        </Field>
        <Field
          label={registering ? "Password (at least 12 characters)" : "Password"}
        >
          <input
            className={fieldClass}
            type="password"
            name="password"
            autoComplete={registering ? "new-password" : "current-password"}
            minLength={registering ? 12 : 1}
            maxLength={128}
            required
          />
        </Field>
        {registering && (
          <div className="grid gap-4 sm:grid-cols-2">
            <CityField />
            <DietField />
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={pending}
          className="mt-2 justify-self-start"
        >
          {pending
            ? "Please wait…"
            : registering
              ? "Create account"
              : "Sign in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        {registering ? "Already have an account? " : "New to Twiggy Genie? "}
        <Link
          className="font-semibold text-primary underline"
          href={registering ? "/login" : "/signup"}
        >
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </>
  );
}
