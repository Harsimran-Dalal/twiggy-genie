"use client";

import { Button } from "@/components/ui/button";

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center gap-4 px-6">
      <h1 className="font-serif text-4xl">Something went wrong</h1>
      <p className="text-muted-foreground">Try loading this page again.</p>
      <Button onClick={reset} className="justify-self-start">
        Try again
      </Button>
    </main>
  );
}
