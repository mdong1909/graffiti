import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Compares without giving away, by how long it takes, how much of the secret was right. */
export const isSameSecret = (sent: string, expected: string) =>
  // Hashed first, because the comparison needs both sides to have one length.
  timingSafeEqual(digest(sent), digest(expected));
