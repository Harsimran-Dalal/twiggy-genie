import { ConfigurationError } from "@/lib/errors";

export function runtimePostgresConnection(
  connectionString: string,
  hosted: boolean,
) {
  const url = new URL(connectionString);
  if (!hosted || !url.hostname.endsWith(".neon.tech"))
    return preservePostgresTlsVerification(connectionString);

  if (!url.hostname.split(".")[0].endsWith("-pooler"))
    throw new ConfigurationError([
      "DATABASE_URL must use a pooled Neon endpoint",
    ]);
  // Keep hostname and certificate verification regardless of pg compatibility options.
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}

export function preservePostgresTlsVerification(connectionString: string) {
  const url = new URL(connectionString);
  const mode = url.searchParams.getAll("sslmode").at(-1);
  const libpqCompatibility =
    url.searchParams.getAll("uselibpqcompat").at(-1) === "true";

  // These modes currently verify the certificate and hostname in node-postgres.
  if (
    !libpqCompatibility &&
    (mode === "prefer" || mode === "require" || mode === "verify-ca")
  ) {
    url.searchParams.set("sslmode", "verify-full");
    return url.toString();
  }

  return connectionString;
}
