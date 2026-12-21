import { defineHandler } from 'void';
import { toHref } from '~/client/href';

// Links from before the move to Better Auth carried the token in the path. Hand it to Better Auth's
// own verifier, which redirects to `/reset-password?token=…`.
export const loader = defineHandler((c) => {
  const token = c.req.param('token');

  if (!token) {
    return c.redirect('/reset-password');
  }

  return c.redirect(toHref(`/api/auth/reset-password/${encodeURIComponent(token)}?callbackURL=%2Freset-password`));
});
