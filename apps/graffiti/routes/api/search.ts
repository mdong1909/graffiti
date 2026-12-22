import { defineHandler } from "void";
import { z } from "zod";

import { searchDocumentsWithKeyword } from "~/server/document/search-documents-with-keyword";
import { appErrorResponse } from "~/server/envelope/app-error-response";
import { requireRouteSession } from "~/server/envelope/route-session";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";

const ZSearchQuerySchema = z.string().trim().min(1).max(1024);

/**
 * The command menu's document search: `?query=` against the titles, recipients and external ids of the documents
 * the user may see in any of their teams. Answers `[{ title, path, value }]`.
 */
export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user } = requireRouteSession();

    const query = ZSearchQuerySchema.safeParse(c.req.query("query") ?? "");

    if (!query.success) {
      return c.json({ error: query.error.message }, 400);
    }

    return c.json(
      await searchDocumentsWithKeyword({
        query: query.data,
        userId: user.id,
      }),
    );
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
