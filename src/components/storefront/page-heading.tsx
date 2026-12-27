import type { ReactNode } from "react";
export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9">
      <div>
        <h1 className="page-heading leading-[0.98] tracking-[-0.065em]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}
