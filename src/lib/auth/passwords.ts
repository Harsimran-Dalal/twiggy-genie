import "server-only";
import { hash, verify, type Options } from "@node-rs/argon2";

const options = {
  algorithm: 2, // Argon2id in the library's published Algorithm enum.
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} satisfies Options;

// A non-account PHC record makes an unknown email perform the same verification work.
const dummyHash =
  "$argon2id$v=19$m=19456,t=2,p=1$ZHVtbXktc2FsdC0xMjM0NQ$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export function hashPassword(password: string) {
  return hash(password, options);
}

export async function verifyPassword(
  password: string,
  hash: string | null | undefined,
) {
  const matches = await verify(hash ?? dummyHash, password);
  return Boolean(hash && matches);
}
