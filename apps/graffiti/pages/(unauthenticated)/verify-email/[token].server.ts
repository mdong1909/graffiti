import { defineHandler } from 'void';
import { toHref } from '~/client/href';

// Links from before the move to Better Auth carried the token in the path. Hand it to Better Auth's
// own verifier, which redirects to `/verify-email` when it is done.
export const loader = defineHandler((c) => {
  const token = c.req.param('token');

  if (!token) {
    return c.redirect('/verify-email');
  }

  return c.redirect(toHref(`/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=%2Fverify-email`));
});
