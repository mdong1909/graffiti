import {
  isGoogleSsoEnabled,
  isMicrosoftSsoEnabled,
  isOidcSsoEnabled,
} from "@graffiti/lib/constants/auth";
import { isValidReturnTo, normalizeReturnTo } from "@graffiti/lib/utils/is-valid-return-to";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Sign Up" }));

export const loader = defineHandler((c) => {
  const rawReturnTo = c.req.query("returnTo");

  return {
    isGoogleSignupEnabled: isGoogleSsoEnabled(),
    isMicrosoftSignupEnabled: isMicrosoftSsoEnabled(),
    isOidcSignupEnabled: isOidcSsoEnabled(),
    returnTo: isValidReturnTo(rawReturnTo) ? normalizeReturnTo(rawReturnTo) : undefined,
  };
});
