import { defineHandler } from "void";
import { z } from "zod";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { searchDocumentsWithKeyword } from "~/tools/esignature/documents/search-documents-with-keyword.server";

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
