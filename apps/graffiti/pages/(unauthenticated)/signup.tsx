import { SignUpForm } from '~/components/forms/signup';
import classes from '~/components/pages/unauthenticated/auth-page.module.css';

import type { Props } from './signup.server';

export default function SignUp({
  isEmailPasswordSignupEnabled,
  isGoogleSignupEnabled,
  isMicrosoftSignupEnabled,
  isOidcSignupEnabled,
  returnTo,
}: Props) {
  return (
    <SignUpForm
      className={classes.signup}
      isEmailPasswordSignupEnabled={isEmailPasswordSignupEnabled}
      isGoogleSignupEnabled={isGoogleSignupEnabled}
      isMicrosoftSignupEnabled={isMicrosoftSignupEnabled}
      isOidcSignupEnabled={isOidcSignupEnabled}
      returnTo={returnTo}
    />
  );
}
