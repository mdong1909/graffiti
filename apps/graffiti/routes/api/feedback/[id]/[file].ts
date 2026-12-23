import { isInlineFileType } from "@graffiti/shared/feedback/files.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { hasActivePermission } from "~/server/team/get-active-team";
import { readFeedbackFile } from "~/tools/feedback/storage.server";

/**
 * One file sent with feedback, for admins only. Images and videos show in the page; anything else downloads, and none
 * of them can run as a page.
 */
export const GET = defineHandler(async (c) => {
  const user = requireAuth(c);

  if (!(await hasActivePermission(Number(user.id), "site.manage"))) {
    return c.notFound();
  }

  const fileId = Number(c.req.param("file"));

  const file = Number.isSafeInteger(fileId)
    ? await readFeedbackFile(c.req.param("id") ?? "", fileId)
    : null;

  if (!file) {
    return c.notFound();
  }

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": file.type,
      "Content-Disposition": contentDisposition(file.name, {
        type: isInlineFileType(file.type) ? "inline" : "attachment",
      }),
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
});
