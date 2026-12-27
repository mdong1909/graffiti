import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import contentDisposition from "content-disposition";
import type { Context } from "hono";

import { PRIVATE_FILE_HEADERS } from "../../server/private-file-headers";

/** A bid's PDF, or a 404 when there is none the caller may open. */
export const bidResponse = (
  c: Context,
  bid: { fileName: string; bytes: Uint8Array | ReadableStream<Uint8Array> } | null,
) => {
  if (!bid) {
    return c.json({ error: "Not found" }, 404);
  }

  return c.body(bid.bytes instanceof Uint8Array ? toArrayBufferBytes(bid.bytes) : bid.bytes, 200, {
    ...PRIVATE_FILE_HEADERS,
    "Content-Type": "application/pdf",
    "Content-Disposition": contentDisposition(`${removePdfExtension(bid.fileName)}.pdf`, {
      type: "inline",
    }),
  });
};
