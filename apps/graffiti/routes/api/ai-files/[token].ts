import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { getExtension, removeFileExtension } from "@graffiti/shared/files/file-types.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { openFileLink, readFileLink } from "~/server/ai-access/file-link";
import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { aiFileLinkRateLimit } from "~/server/rate-limit/rate-limits";

/** The original of a file, for an AI app that Graffiti gave the link to. */
export const GET = defineHandler(
  rateLimitMiddleware(aiFileLinkRateLimit, {
    identifier: (c) => readFileLink(c.req.param("token") ?? "")?.userId.toString(),
  }),
  async (c) => {
    const file = await openFileLink(c.req.param("token") ?? "", new Date());

    if (!file) {
      return c.json({ error: "This link is invalid or has expired" }, 403);
    }

    const { name, contentType, bytes } = file;

    return new Response(bytes instanceof Uint8Array ? toArrayBufferBytes(bytes) : bytes, {
      headers: {
        ...PRIVATE_FILE_HEADERS,
        "Content-Type": contentType,
        "Content-Disposition": contentDisposition(
          `${removeFileExtension(name)}.${getExtension(contentType)}`,
          { type: "attachment" },
        ),
        "Referrer-Policy": "no-referrer",
      },
    });
  },
);
