import { getTools } from "../tools/registry";

export type Section = "public" | "authenticated" | "admin";

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export const getSection = (path: string): Section => {
  if (isUnder(path, "/admin")) {
    return "admin";
  }

  // `/` decides for itself where to send a visitor.
  if (isUnder(path, "/settings") || getTools().some((tool) => isUnder(path, tool.href))) {
    return "authenticated";
  }

  return "public";
};

/** Where a page's old address is now, or null for one that never moved. Emails and bookmarks still use them. */
export const getPageRedirect = (path: string): string | null =>
  MOVED_PAGES[path.replace(/\/$/, "")] ?? null;

const MOVED_PAGES: Record<string, string | undefined> = {
  "/settings/profile": "/settings",
  "/settings/teams": "/settings#teams",
  "/settings/security": "/settings#security",
  "/settings/general": "/settings/team",
  "/settings/document": "/settings/team#documents",
  "/settings/email": "/settings/team#email",
  "/settings/reminders": "/settings/team#reminders",
  "/settings/certificates": "/settings/team#certificates",
  "/settings/members": "/settings/team#members",
};
