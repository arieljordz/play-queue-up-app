import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// The asynchronous version: hashing takes a while, and must not hold up other requests.
const derive = promisify<string, Buffer, number, Buffer>(scrypt);

/** A PIN or password as stored. The salt is random, so it also identifies this secret. */
export type Secret = { salt: string; hash: string };

export async function hashSecret(value: string): Promise<Secret> {
  const salt = randomBytes(16);
  return { salt: salt.toString("hex"), hash: (await derive(value, salt, 32)).toString("hex") };
}

export async function secretMatches(value: string, secret: Secret) {
  const actual = await derive(value, Buffer.from(secret.salt, "hex"), 32);
  return timingSafeEqual(actual, Buffer.from(secret.hash, "hex"));
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Compares without revealing, by how long it takes, where the two differ. */
export const sameText = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
