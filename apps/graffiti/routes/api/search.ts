import { searchDocumentsWithKeyword } from "@graffiti/lib/server-only/document/search-documents-with-keyword";
import { apiFateRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { defineHandler } from "void";
import { z } from "zod";

import { appErrorResponse } from "~/server/envelope/app-error-response";
import { requireRouteSession } from "~/server/envelope/route-session";
import { rateLimitMiddleware } from "~/server/rate-limit";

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
