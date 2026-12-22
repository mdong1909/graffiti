import { adminGlobalSearch } from "@graffiti/lib/server-only/admin/admin-global-search";
import { apiFateRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { ZAdminSearchRequestSchema } from "@graffiti/lib/types/admin/admin-search";
import type { TAdminSearchResponse } from "@graffiti/lib/types/admin/admin-search";
import { isAdmin } from "@graffiti/lib/utils/is-admin";
import { defineHandler } from "void";
import { getSession } from "void/auth";

import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { toSessionState } from "../../../src/shared/session-state";

/**
 * The admin command-menu search: `?query=`. Signed-out and non-admin callers get 401, as tRPC's `adminProcedure`
 * answered.
 */
export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  const user = toSessionState(getSession())?.user;

  if (!user) {
    return c.json(
      {
        message: "You must be logged in to perform this action.",
      },
      401,
    );
  }

  // `assertUserNotDisabled`'s refusal, as tRPC sent it: a disabled admin's session can outlive `disableUser`.
  if (user.banned) {
    return c.json(
      {
        message: "Account disabled",
      },
      403,
    );
  }

  if (!isAdmin(user)) {
    return c.json(
      {
        message: "Not authorized to perform this action.",
      },
      401,
    );
  }

  const parsed = ZAdminSearchRequestSchema.safeParse({
    query: c.req.query("query"),
  });

  if (!parsed.success) {
    return c.json(
      {
        message: "Invalid search query.",
      },
      400,
    );
  }

  const groups = await adminGlobalSearch({
    query: parsed.data.query,
  });

  return c.json({
    groups,
  } satisfies TAdminSearchResponse);
});
