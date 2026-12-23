import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { filedFileRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { readFiledPdf } from "~/tools/files/read-filed-pdf.server";

/** One PDF of a filed document, for someone who may see the estate's files. `?download=1` saves it. */
export const GET = defineHandler(rateLimitMiddleware(filedFileRateLimit), async (c) => {
  try {
    const { user } = requireRouteSession();
    const file = await readFiledPdf(user.id, c.req.param("id") ?? "");

    if (!file) {
      return c.json({ error: "Not found" }, 404);
    }

    return c.body(toArrayBufferBytes(file.bytes), 200, {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(`${removePdfExtension(file.title)}.pdf`, {
        type: c.req.query("download") === "1" ? "attachment" : "inline",
      }),
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
