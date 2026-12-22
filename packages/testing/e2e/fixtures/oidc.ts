import type { APIRequestContext } from "@playwright/test";

import { getAppUrl } from "./app-url";
import { authHeaders } from "./authentication";
import { readJson } from "./json";

type SignInWithOidcOptions = {
  email: string;
  isEmailVerified?: boolean;
};

/**
 * Signs in through the test identity provider as a person with this email, redirect by redirect, and returns
 * where the app sends the browser at the end, with the code of a refusal.
 */
export const signInWithOidc = async (
  api: APIRequestContext,
  { email, isEmailVerified = true }: SignInWithOidcOptions,
) => {
  const start = await api.post(`${getAppUrl()}/api/auth/sign-in/social`, {
    headers: authHeaders(),
    data: {
      provider: "oidc",
      callbackURL: "/",
      errorCallbackURL: "/signin",
    },
  });

  if (!start.ok()) {
    throw new Error(
      `Starting the OIDC sign-in failed with ${start.status()}: ${await start.text()}`,
    );
  }

  const { url } = await readJson<{ url: string }>(start);
  const authorizeUrl = new URL(url);

  authorizeUrl.searchParams.set("email", email);
  authorizeUrl.searchParams.set("email_verified", String(isEmailVerified));

  const callbackUrl = await followRedirect(api, authorizeUrl.toString());
  const landing = new URL(await followRedirect(api, callbackUrl), getAppUrl());

  return {
    path: landing.pathname,
    error: landing.searchParams.get("error"),
  };
};

const followRedirect = async (api: APIRequestContext, url: string) => {
  const response = await api.get(url, {
    headers: authHeaders(),
    maxRedirects: 0,
  });

  const { location } = response.headers();

  if (!location) {
    throw new Error(
      `${url} answered ${response.status()} without a redirect: ${await response.text()}`,
    );
  }

  return location;
};
