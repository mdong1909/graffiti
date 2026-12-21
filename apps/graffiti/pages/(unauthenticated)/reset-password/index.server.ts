import { isSigninEnabledForProvider } from '@graffiti/lib/constants/auth';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Reset Password' }));

// Better Auth verifies the token at `/api/auth/reset-password/<token>`, then redirects here with
// `?token=` or, when the token is bad or expired, `?error=INVALID_TOKEN`.
export const loader = defineHandler((c) => {
  if (!isSigninEnabledForProvider('email')) {
    return c.redirect('/signin');
  }

  const token = c.req.query('token');

  return {
    token: c.req.query('error') ? undefined : token,
  };
});
