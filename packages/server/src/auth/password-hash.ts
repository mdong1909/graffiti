import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// The scheme Void configures for Better Auth (`voidAuthPassword` in `void/auth`): scrypt with
// N=16384, r=16, p=1, a 64-byte key and a 16-byte salt, stored as `salt:key` in hex. Package code
// cannot import it, and needs it to seed users that sign in through Better Auth and to check a
// password when someone confirms who they are.
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

const SCRYPT_OPTIONS = {
  N: 16_384,
  r: 16,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

const deriveKey = (password: string, salt: string) =>
  scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH, SCRYPT_OPTIONS);

export const hashPassword = (password: string) => {
  const salt = randomBytes(SALT_LENGTH).toString("hex");

  return `${salt}:${deriveKey(password, salt).toString("hex")}`;
};

export const verifyPasswordHash = ({ hash, password }: { hash: string; password: string }) => {
  const [salt, key, ...extra] = hash.split(":");

  if (!salt || !key || extra.length > 0 || key.length !== KEY_LENGTH * 2) {
    return false;
  }

  return timingSafeEqual(deriveKey(password, salt), Buffer.from(key, "hex"));
};
