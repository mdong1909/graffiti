import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { filePdfRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { readFilePdf } from "~/tools/files/read-file-pdf.server";

/** One version of a file, for someone who may see the estate's files. `?download=1` saves it. */
export const GET = defineHandler(rateLimitMiddleware(filePdfRateLimit), async (c) => {
  try {
    const { user } = requireRouteSession();
    const file = await readFilePdf(user.id, c.req.param("id") ?? "");

    if (!file) {
      return c.json({ error: "Not found" }, 404);
    }

    return c.body(toArrayBufferBytes(file.bytes), 200, {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(`${removePdfExtension(file.name)}.pdf`, {
        type: c.req.query("download") === "1" ? "attachment" : "inline",
      }),
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
