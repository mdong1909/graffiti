import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Whether the request carries `AUTH_TRUSTED_KEY`, which lets E2E tests skip limits and write seed files. Vite turns
 * `import.meta.env.DEV` into `false` in a build and drops the rest, so a deployed app accepts no key, even a right one.
 */
export const hasTrustedKey = (headers: Headers, trustedKey: string | undefined): boolean => {
  if (!import.meta.env.DEV) {
    return false;
  }

  const sentKey = headers.get("x-auth-trusted-key");

  if (!trustedKey || !sentKey) {
    return false;
  }

  // Hashed first, because the comparison needs both sides to have one length.
  return timingSafeEqual(digest(sentKey), digest(trustedKey));
};
