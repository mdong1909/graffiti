import { isSigninEnabledForProvider } from '@documenso/lib/constants/auth';
import { Link, redirect } from 'react-router';

import { ForgotPasswordForm } from '~/components/forms/forgot-password';
import { appMetaTags } from '~/utils/meta';

export function meta() {
  return appMetaTags('Forgot Password');
}

export async function loader() {
  if (!isSigninEnabledForProvider('email')) {
    throw redirect('/signin');
  }

  return null;
}

export default function ForgotPasswordPage() {
  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-3xl">Forgot your password?</h1>

        <p className="mt-2 text-muted-foreground text-sm">
          No worries, it happens! Enter your email and we'll email you a special link to reset your password.
        </p>

        <ForgotPasswordForm className="mt-4" />

        <p className="mt-6 text-center text-muted-foreground text-sm">
          Remembered your password?{' '}
          <Link to="/signin" className="text-primary duration-200 hover:opacity-70">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
