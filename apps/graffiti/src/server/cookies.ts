import type { ColorMode } from "@graffiti/shared/theme/appearance.ts";

import { SIDEBAR_COOKIE } from "../shared/sidebar-cookie";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const readCookie = (cookieHeader: string | null | undefined, name: string) => {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");

    if (part.slice(0, separator).trim() !== name) {
      continue;
    }

    // Middleware reads these on every request, so a malformed value must count as absent rather
    // than fail every page until the cookie is cleared.
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
};

/** The person's light or dark choice, or `auto`, which follows their device, when they have made none. */
export const readColorMode = (cookieHeader: string | null | undefined): ColorMode => {
  const value = readCookie(cookieHeader, "theme");

  return value === "light" || value === "dark" ? value : "auto";
};

export const isAnimationsDisabled = (cookieHeader: string | null | undefined) =>
  readCookie(cookieHeader, "__disable_animations") === "true";

/** Whether the sidebar shows names beside its icons. Open until the person collapses it. */
export const isSidebarExpanded = (cookieHeader: string | null | undefined) =>
  readCookie(cookieHeader, SIDEBAR_COOKIE) !== "0";

type CookieOptions = {
  isSecure: boolean;
  httpOnly?: boolean;
};

export const serializeCookie = (name: string, value: string | null, options: CookieOptions) => {
  const attributes = [
    `${name}=${value === null ? "" : encodeURIComponent(value)}`,
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${value === null ? 0 : ONE_YEAR_SECONDS}`,
  ];

  if (options.httpOnly ?? true) {
    attributes.push("HttpOnly");
  }

  if (options.isSecure) {
    attributes.push("Secure");
  }

  return attributes.join("; ");
};
