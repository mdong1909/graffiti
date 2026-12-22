import { SignUpForm } from "~/client/auth/signup";

import type { Props } from "./signup.server";

import classes from "~/client/auth/auth-page.module.css";

export default function SignUp({
  isGoogleSignupEnabled,
  isMicrosoftSignupEnabled,
  isOidcSignupEnabled,
  returnTo,
}: Props) {
  return (
    <SignUpForm
      className={classes.signup}
      isGoogleSignupEnabled={isGoogleSignupEnabled}
      isMicrosoftSignupEnabled={isMicrosoftSignupEnabled}
      isOidcSignupEnabled={isOidcSignupEnabled}
      returnTo={returnTo}
    />
  );
}
