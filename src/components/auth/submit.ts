export async function submitJson(
  url: string,
  method: "POST" | "PATCH",
  data?: Record<string, unknown>,
) {
  const response = await fetch(url, {
    method,
    ...(data && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  });
  if (response.ok) return;
  const body = await response.json().catch(() => null);
  const message = body?.error?.message;
  throw new Error(
    typeof message === "string"
      ? message
      : "The request could not be completed.",
  );
}
