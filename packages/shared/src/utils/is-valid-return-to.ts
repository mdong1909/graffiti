import { getBasePath, getAppUrl } from "../constants/app.ts";

/**
 * The origin of the web app, ignoring any sub-path getAppUrl carries.
 */
const getWebAppOrigin = () => {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return getAppUrl();
  }
};

export const isValidReturnTo = (returnTo?: string) => {
  if (!returnTo) {
    return false;
  }

  try {
    // Decode if it's URL encoded
    const decodedReturnTo = decodeURIComponent(returnTo);
    const returnToUrl = new URL(decodedReturnTo, getAppUrl());

    // Compare against the origin, not the raw env value: when the app is served
    // under a sub-path getAppUrl is e.g. "https://host/ESign", which
    // never equals a URL's origin ("https://host").
    if (returnToUrl.origin !== getWebAppOrigin()) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

export const normalizeReturnTo = (returnTo?: string) => {
  if (!returnTo) {
    return undefined;
  }

  try {
    // Decode if it's URL encoded
    const decodedReturnTo = decodeURIComponent(returnTo);
    const returnToUrl = new URL(decodedReturnTo, getAppUrl());

    const basePath = getBasePath();

    // "/..//evil.test" resolves to this app's origin with the path "//evil.test", which a browser reads as another
    // host.
    let pathname = returnToUrl.pathname.replace(/^\/+/, "/");

    // A root-relative returnTo ("/inbox") resolves to a pathname without the
    // sub-path, so re-apply it when it is missing.
    if (basePath && pathname !== basePath && !pathname.startsWith(`${basePath}/`)) {
      pathname = `${basePath}${pathname}`;
    }

    return `${pathname}${returnToUrl.search}${returnToUrl.hash}`;
  } catch {
    return undefined;
  }
};
