import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import type { RouteUrl } from "void/routes";

// Declare the rewrite URLs configured in `void.config.ts#routing.rewrites` so
// typed `<Link href>` accepts `/~username` and `/+team` without type assertions.
declare module "void/routes" {
  interface EncodedRoutePathMap {
    person: `/~${string}`;
    team: `/+${string}`;
  }
}

/** Minimal user identity shape shared across display helpers and Void's `AuthUser`. */
export interface UserIdentity {
  email: string;
  name?: string | null;
}

/** The few fields shown for a person in a list: a manager, a report, a team member. */
export interface PersonSummary {
  name: string;
  email: string | null;
  title: string | null;
  /** When false the avatar shows initials without trying to load a photo. */
  hasPhoto: boolean;
  /** Only known where the source lists it (Backstage does, via Workday). */
  timeZone?: TimeZone | null;
  /** Workday's location string, e.g. "Remote - Japan"; only where the source lists it. */
  location?: string | null;
}

/** Static fallback user used only in local development when Access headers are absent. */
export const DEV_FALLBACK_USER = {
  email: "dev@graffiti.local",
  name: "Local Dev",
} as const;

/** The trimmed string, or `null` when the value is not a string or is blank. */
export function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function emailLocalPart(email: string): string {
  const at = email.indexOf("@");
  return (at === -1 ? email : email.slice(0, at)).trim();
}

/** The domain every Graffiti username belongs to: `sitamet` is `sitamet@example.com`. */
export const USERNAME_DOMAIN = "cloudflare.com";

/**
 * Their Graffiti username for a Cloudflare address; people outside Cloudflare have none. The
 * domain is checked because a username is who someone is to every check that compares
 * usernames (their own profile, their wall, their emoji), and `alice@elsewhere.com` mustn't
 * become `alice` if Access ever admits other domains.
 */
export function getCloudflareUsername(email: string | null | undefined): string | null {
  const address = email?.trim().toLowerCase() ?? "";
  if (!address.endsWith(`@${USERNAME_DOMAIN}`)) {
    return null;
  }
  const local = emailLocalPart(address);
  return local.length > 0 ? local : null;
}

/**
 * Graffiti username for a signed-in user (e.g. `sitamet`): their Cloudflare address's local
 * part, or local dev's fallback user's, which signs nobody in outside dev builds. Anyone else
 * has none.
 */
export function getUserUsername(user: Pick<UserIdentity, "email">): string | null {
  const address = user.email.trim().toLowerCase();
  return address === DEV_FALLBACK_USER.email
    ? emailLocalPart(address)
    : getCloudflareUsername(address);
}

/** The address a username stands for. */
export function emailForUsername(username: string): string {
  return `${username}@${USERNAME_DOMAIN}`;
}

/**
 * Graffiti profile URL (`/~username`) for a user, or `null` when no username
 * can be derived from their email.
 */
export function getUserProfileHref(user: Pick<UserIdentity, "email">): RouteUrl | null {
  const username = getUserUsername(user);
  if (!username) {
    return null;
  }
  return `/~${encodeURIComponent(username)}`;
}

/**
 * Best human-readable label for a user: their IdP display name when known,
 * otherwise the local-part of their email address.
 */
export function getUserDisplayName(user: UserIdentity): string {
  const name = user.name?.trim();
  if (name) {
    return name;
  }
  return emailLocalPart(user.email) || user.email;
}
