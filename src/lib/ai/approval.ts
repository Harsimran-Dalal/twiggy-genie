import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { z } from "zod";

const handle = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const approval = z.object({
  confirmation_id: handle,
  second_confirmation_id: handle.optional(),
});
type Approval = z.output<typeof approval>;
const key = (secret: string) =>
  createHash("sha256")
    .update("twiggy-genie-approval-v1:")
    .update(secret)
    .digest();

export function sealApproval(secret: string, owner: string, value: Approval) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  cipher.setAAD(Buffer.from(owner));
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}

export function openApproval(secret: string, owner: string, sealed: string) {
  const bytes = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(secret),
    bytes.subarray(0, 12),
  );
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return approval.parse(
    JSON.parse(
      Buffer.concat([
        decipher.update(bytes.subarray(28)),
        decipher.final(),
      ]).toString("utf8"),
    ),
  );
}
