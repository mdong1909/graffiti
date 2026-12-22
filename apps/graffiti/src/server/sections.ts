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

/**
 * `/settings` has no page of its own, so a direct visit lands on its first one. In-app links already point at the
 * subpages.
 */
export const getPageRedirect = (path: string): string | null =>
  path === "/settings" || path === "/settings/" ? "/settings/profile" : null;
