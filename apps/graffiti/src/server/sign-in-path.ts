/**
 * Where a signed-out visitor goes to sign in. A page they asked for comes back after signing in, so a link in an email
 * still opens what it points at.
 */
export const getSignInPath = ({ method, url }: { method: string; url: string }) => {
  const { pathname, search } = new URL(url);

  if (method !== "GET" || `${pathname}${search}` === "/") {
    return "/signin";
  }

  return `/signin?returnTo=${encodeURIComponent(`${pathname}${search}`)}`;
};
