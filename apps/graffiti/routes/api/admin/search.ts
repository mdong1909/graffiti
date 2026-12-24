import { ZAdminSearchRequestSchema } from "@graffiti/shared/types/admin/admin-search.ts";
import type { TAdminSearchResponse } from "@graffiti/shared/types/admin/admin-search.ts";
import { defineHandler } from "void";
import { getSession } from "void/auth";

import { adminGlobalSearch } from "~/server/admin/admin-global-search";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { hasActivePermission } from "~/server/team/get-active-team";

import { rateLimitMiddleware } from "../../../src/server/rate-limit";
import { toSessionState } from "../../../src/shared/session-state";

/**
 * The header's search of the admin pages: `?query=`. Signed-out and non-admin callers get 401, as tRPC's `adminProcedure`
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

  if (!(await hasActivePermission(user.id, "site.manage"))) {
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
