import { hasEstate } from "@db/estate";
import {
  isGoogleSsoEnabled,
  isMicrosoftSsoEnabled,
  isOidcSsoEnabled,
  getOidcProviderLabel,
} from "@graffiti/shared/constants/auth.ts";
import { isValidReturnTo, normalizeReturnTo } from "@graffiti/shared/utils/is-valid-return-to.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { toHref } from "~/client/url/href";

import { getOptionalSessionState } from "../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Sign In" }));

export const loader = defineHandler(async (c) => {
  const rawReturnTo = c.req.query("returnTo");

  const returnTo = isValidReturnTo(rawReturnTo) ? normalizeReturnTo(rawReturnTo) : undefined;

  if (getOptionalSessionState()) {
    return c.redirect(toHref(returnTo || "/"));
  }

  // Nobody can sign in before there is an estate.
  if (!(await hasEstate())) {
    return c.redirect("/setup");
  }

  return {
    isGoogleSSOEnabled: isGoogleSsoEnabled(),
    isMicrosoftSSOEnabled: isMicrosoftSsoEnabled(),
    isOIDCSSOEnabled: isOidcSsoEnabled(),
    oidcProviderLabel: getOidcProviderLabel(),
    returnTo,
    errorCode: c.req.query("error")?.toUpperCase(),
  };
});
