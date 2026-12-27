import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { getExtension, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { filePdfRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import { readFileVersion } from "~/tools/files/read-file.server";

/** One version of a file, for someone who may see the estate's files. `?download=1` saves it. */
export const GET = defineHandler(rateLimitMiddleware(filePdfRateLimit), async (c) => {
  try {
    const { user } = requireRouteSession();
    const file = await readFileVersion(user.id, c.req.param("id") ?? "");

    if (!file) {
      return c.json({ error: "Not found" }, 404);
    }

    // The app shows a photo in an <img>, which takes an attachment too. Opened by itself it's saved.
    const isPdf = file.contentType === "application/pdf";

    return c.body(
      file.bytes instanceof Uint8Array ? toArrayBufferBytes(file.bytes) : file.bytes,
      200,
      {
        ...PRIVATE_FILE_HEADERS,
        "Content-Type": file.contentType,
        "Content-Disposition": contentDisposition(
          `${removeFileExtension(file.name)}.${getExtension(file.contentType)}`,
          {
            type: isPdf && c.req.query("download") !== "1" ? "inline" : "attachment",
          },
        ),
      },
    );
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
