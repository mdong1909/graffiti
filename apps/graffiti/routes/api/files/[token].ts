import { verifyFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";
import { storage } from "void/storage";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";

export const GET = defineHandler(async (c) => {
  const payload = verifyFileDownloadToken({
    token: c.req.param("token") ?? "",
  });

  if (!payload) {
    return c.json({ error: "This link is invalid or has expired" }, 403);
  }

  const object = await storage.get(payload.key);

  if (!object) {
    return c.json({ error: "File not found" }, 404);
  }

  const headers = new Headers();

  object.writeHttpMetadata(headers);

  for (const [name, value] of Object.entries(PRIVATE_FILE_HEADERS)) {
    headers.set(name, value);
  }

  // An uploaded file can contain scripts, so only a PDF the viewer asked for is shown in the browser.
  const isInlinePdf = payload.isInline && headers.get("Content-Type") === "application/pdf";

  if (isInlinePdf) {
    headers.set("Content-Disposition", "inline");
  } else {
    const fileName = payload.key.split("/").pop() ?? "file";

    headers.set("Content-Disposition", contentDisposition(fileName, { type: "attachment" }));
  }

  return new Response(object.body, { headers });
});
