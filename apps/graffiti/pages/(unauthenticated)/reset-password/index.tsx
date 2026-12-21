import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';

import { ResetPasswordForm } from '~/components/forms/reset-password';

import type { Props } from './index.server';

export default function ResetPasswordPage({ token }: Props) {
  if (!token) {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="w-full">
          <h1 className="font-semibold text-3xl">Unable to reset password</h1>

          <p className="mt-2 text-muted-foreground text-sm">
            The token you have used to reset your password is either expired or it never existed. If you have still
            forgotten your password, please request a new reset link.
          </p>

          <Button className="mt-4" asChild>
            <Link href="/signin">Return to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="w-full">
        <h1 className="font-semibold text-4xl">Reset Password</h1>

        <p className="mt-2 text-muted-foreground text-sm">Please choose your new password</p>

        <ResetPasswordForm token={token} className="mt-4" />

        <p className="mt-6 text-center text-muted-foreground text-sm">
          Don't have an account?{' '}
          <Link href="/signup" className="text-primary duration-200 hover:opacity-70">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
