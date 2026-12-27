const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// `/api/auth` is left out on purpose: Better Auth checks the origin of its own requests against
// `trustedOrigins`, and a second check here would have to agree with it.
const GUARDED_PREFIXES = [
  "/fate",
  "/api/account",
  "/api/bid",
  "/api/feedback",
  "/api/files",
  "/api/csc",
  "/api/invite",
  "/api/issues",
  "/api/setup",
  "/api/sign",
  "/api/vendors",
];

const isGuardedPath = (path: string) =>
  GUARDED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

type SameSiteRequest = {
  method: string;
  path: string;
  origin: string | undefined;

  /**
   * The origin the request was made to.
   */
  appOrigin: string;
};

/**
 * Origin check for cookie-authenticated mutations, on top of the `SameSite=Lax` session cookie: a
 * same-site subdomain, or an older browser without SameSite support, could otherwise send
 * credentialed form or fetch requests that skip the CORS preflight.
 */
export const isAllowedSameSite = ({ method, path, origin, appOrigin }: SameSiteRequest) => {
  if (SAFE_METHODS.has(method.toUpperCase()) || !isGuardedPath(path)) {
    return true;
  }

  return origin === appOrigin;
};
