import { isSigninEnabledForProvider } from '@documenso/lib/constants/auth';
import { Button } from '@documenso/ui/primitives/button';
import { Link, redirect } from 'react-router';

import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Reset Password');
}

export async function loader() {
  if (!isSigninEnabledForProvider('email')) {
    throw redirect('/signin');
  }

  return null;
}

export default function ResetPasswordPage() {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-3xl">Unable to reset password</h1>

        <p className="mt-2 text-muted-foreground text-sm">
          The token you have used to reset your password is either expired or it never existed. If you have still
          forgotten your password, please request a new reset link.
        </p>

        <Button className="mt-4" asChild>
          <Link to="/signin">Return to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
