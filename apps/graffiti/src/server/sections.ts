export type Section = "public" | "authenticated" | "admin";

// `/t/:teamUrl/signin` is a team's SSO sign-in page, for people who are not signed in yet. `/`
// decides for itself where to send a visitor.
const AUTHENTICATED_PREFIXES = ["/settings", "/t"];

const TEAM_SIGNIN_PATH = /^\/t\/[^/]+\/signin\/?$/;

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export const getSection = (path: string): Section => {
  if (isUnder(path, "/admin")) {
    return "admin";
  }

  if (TEAM_SIGNIN_PATH.test(path)) {
    return "public";
  }

  if (AUTHENTICATED_PREFIXES.some((prefix) => isUnder(path, prefix))) {
    return "authenticated";
  }

  return "public";
};

/**
 * Direct visits to a settings section without an index page land on its first page. In-app links
 * already point at the subpages.
 */
export const getPageRedirect = (path: string): string | null => {
  if (path === "/documents" || path === "/documents/folders") {
    return "/";
  }

  if (path === "/settings" || path === "/settings/") {
    return "/settings/profile";
  }

  const teamSettingsMatch = path.match(/^\/t\/([^/]+)\/settings\/?$/);

  if (teamSettingsMatch) {
    return `/t/${teamSettingsMatch[1]}/settings/general`;
  }

  return null;
};

/**
 * The team URL in `/t/:teamUrl/...`, or null.
 */
export const getTeamUrlFromPath = (path: string): string | null => {
  const match = path.match(/^\/t\/([^/]+)/);

  return match ? match[1] : null;
};

/**
 * The recipient pages (signing and reporting), which carry `graffiti-branded` on `<body>` so the
 * team's branding reaches portaled dialogs and popovers.
 */
export const isRecipientPath = (path: string): boolean => {
  return /^\/(sign|report)\/[^/]+/.test(path);
};
