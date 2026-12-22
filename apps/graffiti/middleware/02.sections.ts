import { defineMiddleware } from "void";
import { requireAuth } from "void/auth";

import { getPageRedirect, getSection } from "../src/server/sections";
import { getSignInPath } from "../src/server/sign-in-path";
import { hasActivePermission } from "../src/server/team/get-active-team";

// Guards whole page sections by path, so a page that forgets its own check is still closed. Void
// has no per-directory middleware under `pages/`, and the guard must also hold when a client
// navigation asks for a page's data on its own, so it lives here and each page's loader checks too.
// `/api/*` counts as public here: every handler under `routes/api` checks its own caller.
export default defineMiddleware(async (c, next) => {
  const { path } = c.req;

  const redirectPath = c.req.method === "GET" ? getPageRedirect(path) : null;

  if (redirectPath) {
    return Response.redirect(new URL(redirectPath, c.req.url), 302);
  }

  const section = getSection(path);

  if (section === "public") {
    await next();

    return;
  }

  const user = requireAuth(c, {
    throwRedirect: getSignInPath(c.req),
  });

  if (section === "admin" && !(await hasActivePermission(Number(user.id), "site.manage"))) {
    return c.redirect("/");
  }

  await next();
});
