import { defineHandler } from 'void';

// Declining happens on the invite page, through `/api/invite/:token/decline`. `action=decline` makes it show the decline-only view.
export const loader = defineHandler((c) => {
  const token = c.req.param('token');

  if (!token) {
    return c.redirect('/');
  }

  return c.redirect(`/organisation/invite/${encodeURIComponent(token)}?action=decline`);
});
