type LogValue =
  | string
  | number
  | boolean
  | null
  | readonly LogValue[]
  | { readonly [key: string]: LogValue };

export type LogFields = Readonly<Record<string, LogValue>>;

const replacement = "[REDACTED]";
const privateKey =
  /authorization|cookie|token|secret|password|api.?key|database.?url|connection.?string|address|email|prompt|transcript/i;

export function redactLogFields(
  fields: LogFields,
  secrets: readonly string[],
): LogFields {
  function redact(value: LogValue): LogValue {
    if (typeof value === "string") {
      let cleaned = value
        .replace(/postgres(?:ql)?:\/\/[^\s"'<>]+/gi, replacement)
        .replace(/\bBearer\s+[^\s"',;]+/gi, replacement);
      for (const secret of secrets) {
        if (secret) cleaned = cleaned.replaceAll(secret, replacement);
      }
      return cleaned;
    }
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(redact);
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        privateKey.test(key) ? replacement : redact(child),
      ]),
    );
  }

  return redact(fields) as LogFields;
}
