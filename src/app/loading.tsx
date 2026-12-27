export default function Loading() {
  return (
    <div
      data-route-loading
      role="status"
      aria-busy="true"
      className="mx-auto max-w-6xl px-5 py-11"
    >
      <span className="sr-only">Loading Twiggy Genie</span>
      <div aria-hidden className="space-y-5 motion-safe:animate-pulse">
        <div className="h-10 w-3/5 rounded-xl bg-muted sm:w-2/5" />
        <div className="h-4 w-1/2 rounded bg-muted" />
        <div className="grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((placeholder) => (
            <div
              key={placeholder}
              className="h-42 rounded-2xl border border-border bg-card"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
