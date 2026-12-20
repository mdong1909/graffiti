import { isSigninEnabledForProvider } from '@documenso/lib/constants/auth';
import { getResetTokenValidity } from '@documenso/lib/server-only/user/get-reset-token-validity';
import { Link, redirect } from 'react-router';

import { ResetPasswordForm } from '~/components/forms/reset-password';
import { appMetaTags } from '~/utils/meta';

import type { Route } from './+types/reset-password.$token';

export function meta() {
  return appMetaTags('Reset Password');
}

export async function loader({ params }: Route.LoaderArgs) {
  if (!isSigninEnabledForProvider('email')) {
    throw redirect('/signin');
  }

  const { token } = params;

  const isValid = await getResetTokenValidity({ token });

  if (!isValid) {
    throw redirect('/reset-password');
  }

  return {
    token,
  };
}

export default function ResetPasswordPage({ loaderData }: Route.ComponentProps) {
  const { token } = loaderData;

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Reset Password</h1>

        <p className="mt-2 text-muted-foreground text-sm">Please choose your new password</p>

        <ResetPasswordForm token={token} className="mt-4" />

        <p className="mt-6 text-center text-muted-foreground text-sm">
          Don't have an account?{' '}
          <Link to="/signup" className="text-primary duration-200 hover:opacity-70">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
