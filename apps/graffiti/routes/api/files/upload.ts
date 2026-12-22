import { createFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { hasActivePermission } from "~/server/team/get-active-roles";
import { putFileServerSide } from "~/server/upload/put-file";

const PDF_MAGIC = "%PDF-";

export const POST = defineHandler(async (c) => {
  const user = requireAuth(c);

  if (!(await hasActivePermission(Number(user.id), "esignature.send"))) {
    return c.json({ error: "Not authorized to perform this action." }, 403);
  }

  const maxBytes = getDocumentUploadSizeLimit() * 1024 * 1024;

  const contentLength = Number(c.req.header("content-length") ?? 0);

  if (contentLength > maxBytes + 1024 * 1024) {
    return c.json({ error: "File too large" }, 413);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.file;

  if (!(file instanceof File)) {
    return c.json({ error: 'Expected a "file" field' }, 400);
  }

  if (file.size > maxBytes) {
    return c.json({ error: "File too large" }, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (new TextDecoder().decode(bytes.subarray(0, PDF_MAGIC.length)) !== PDF_MAGIC) {
    return c.json({ error: "Only PDF files can be uploaded" }, 415);
  }

  const { data: key } = await putFileServerSide(
    new File([bytes], file.name, {
      type: "application/pdf",
    }),
  );

  const token = createFileDownloadToken({
    key,
    isInline: true,
    now: Date.now(),
  });

  return c.json({
    key,
    url: `/api/files/${token}`,
  });
});
