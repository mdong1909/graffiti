import { ESIGNATURE_PATH } from "../tools/esignature/paths";
import { getToolForPath } from "../tools/registry";

export type Section = "public" | "authenticated";

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export const getSection = (path: string): Section => {
  if (
    isUnder(path, "/search") ||
    isUnder(path, "/settings") ||
    // Contracts' old addresses, which only lead a signed-in person to the file.
    isUnder(path, ESIGNATURE_PATH) ||
    getToolForPath(path) !== null
  ) {
    return "authenticated";
  }

  return "public";
};

/** Where a page's old address is now, or null for one that never moved. Emails and bookmarks still use them. */
export const getPageRedirect = (path: string): string | null => {
  const page = path.replace(/\/$/, "");

  if (isUnder(page, "/admin/users")) {
    return "/settings/estate#members";
  }

  // The rest of the admin panel is gone.
  if (isUnder(page, "/admin")) {
    return "/settings/estate";
  }

  return MOVED_PAGES[page] ?? null;
};

const MOVED_PAGES: Record<string, string | undefined> = {
  "/feed": "/",
  "/esignature": "/files",
  "/settings/profile": "/settings",
  "/settings/teams": "/settings",
  "/settings/security": "/settings#security",
  "/settings/team": "/settings/estate",
  "/settings/general": "/settings/estate",
  "/settings/document": "/settings/estate#documents",
  "/settings/email": "/settings/estate#email",
  "/settings/reminders": "/settings/estate",
  "/settings/certificates": "/settings/estate#certificates",
  "/settings/members": "/settings/estate#members",
};
