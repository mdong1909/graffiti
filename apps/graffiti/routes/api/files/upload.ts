import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { MAX_PHOTO_BYTES, PDF_TYPE, readUploadType } from "@graffiti/shared/files/file-types.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { hasActivePermission } from "~/server/team/get-active-team";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { addUploadedPdf, addUploadedPhoto } from "~/tools/files/add-file.server";
import { MAX_PREVIEW_BYTES } from "~/tools/files/preview";
import { readUploadParts } from "~/tools/files/preview.server";
import { MAX_SAMPLE_BYTES } from "~/tools/files/sample";

// What a multipart body holds besides the file: the picture of its first page, what the AI reads, and the form itself.
const FORM_OVERHEAD_BYTES = MAX_PREVIEW_BYTES + MAX_SAMPLE_BYTES + megabytesToBytes(1);

/** Adds one PDF or photo to the files of the uploader's estate: `file`, and with a PDF optionally `preview`, a picture of its first
 * page, `sample`, what the AI reads of it, `text`, its words for search, and
 * `originalSize`, its bytes before the browser made it smaller. */
export const POST = defineHandler(async (c) => {
  const user = requireAuth(c);
  const userId = Number(user.id);

  // Before the body is read. `addUploadedPdf` asks again.
  if (!(await hasActivePermission(userId, "files.upload"))) {
    return c.json({ error: "Not authorized to perform this action." }, 403);
  }

  const maxBytes = megabytesToBytes(getDocumentUploadSizeLimit());
  const tooLarge = `Files can be up to ${getDocumentUploadSizeLimit()} MB`;

  if (Number(c.req.header("content-length") ?? 0) > maxBytes + FORM_OVERHEAD_BYTES) {
    return c.json({ error: tooLarge }, 413);
  }

  const body = await c.req.parseBody().catch(() => null);
  const file = body?.file;

  if (!(file instanceof File)) {
    return c.json({ error: 'Expected a "file" field' }, 400);
  }

  if (file.size > maxBytes) {
    return c.json({ error: tooLarge }, 413);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  const type = readUploadType(bytes);

  if (!type) {
    return c.json({ error: "Only PDFs and photos can be uploaded" }, 415);
  }

  if (type !== PDF_TYPE) {
    if (file.size > MAX_PHOTO_BYTES) {
      return c.json({ error: "Photos can be up to 20 MB" }, 413);
    }

    try {
      return c.json(await addUploadedPhoto(userId, { name: file.name, bytes, type }));
    } catch (error) {
      return appErrorResponse(c, error);
    }
  }

  return c.json(
    await addUploadedPdf(userId, {
      name: file.name,
      bytes,
      originalSize: readOriginalSize(body?.originalSize),
      ...readUploadParts((name) => body?.[name]),
    }),
  );
});

const readOriginalSize = (part: unknown) =>
  typeof part === "string" && /^\d{1,12}$/.test(part) ? Number(part) : undefined;
