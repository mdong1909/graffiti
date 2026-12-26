import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { defineHandler } from "void";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { filePreviewRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { PREVIEW_TYPE } from "~/tools/files/preview.server";
import { readFilePreview } from "~/tools/files/read-file.server";

/** The picture of one version's first page, or with `?for=tile` the part its tile shows, for someone who may see the estate's files. */
export const GET = defineHandler(rateLimitMiddleware(filePreviewRateLimit), async (c) => {
  try {
    const { user } = requireRouteSession();
    const bytes = await readFilePreview(user.id, c.req.param("id") ?? "", {
      isForTile: c.req.query("for") === "tile",
    });

    if (!bytes) {
      return c.json({ error: "Not found" }, 404);
    }

    return c.body(toArrayBufferBytes(bytes), 200, {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": PREVIEW_TYPE,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
