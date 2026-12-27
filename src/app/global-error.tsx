"use client";

import { Button } from "@/components/ui/button";
import "./globals.css";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en-IN">
      <body>
        <main className="mx-auto grid min-h-screen max-w-md content-center gap-4 px-6">
          <h1 className="font-serif text-4xl">Twiggy Genie couldn’t load</h1>
          <Button onClick={reset} className="justify-self-start">
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
