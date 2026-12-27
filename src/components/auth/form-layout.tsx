import Image from "next/image";
import type { ReactNode } from "react";
import { Brand } from "@/components/storefront/brand";

export function FormLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl items-center px-4 py-6 sm:px-9 sm:py-10">
      <div className="grid w-full overflow-hidden rounded-[1.7rem] border border-border bg-card shadow-[0_15px_55px_#452a1214] lg:grid-cols-[1.04fr_0.96fr]">
        <section className="px-5 py-8 sm:p-11">
          <Brand />
          <h1 className="mt-8 mb-7 page-heading leading-[0.95] tracking-[-0.06em]">
            {title}
          </h1>
          {children}
        </section>
        <figure className="relative hidden min-h-[31rem] bg-[#33261e] lg:block">
          <Image
            src="/food/tandoori-table.webp"
            alt=""
            fill
            sizes="48vw"
            className="object-cover"
          />
          <figcaption className="absolute bottom-7 left-7 rounded-full bg-white px-6 py-3 font-bold">
            What’s cooking today?
          </figcaption>
        </figure>
      </div>
    </main>
  );
}
