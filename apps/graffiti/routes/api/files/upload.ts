import { db } from "@db/client";
import { hashBytes } from "@graffiti/server/crypto/hash-bytes.ts";
import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { SEE_FILES, UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  MAX_PHOTO_BYTES,
  PDF_TYPE,
  readUploadType,
  UNSUPPORTED_UPLOAD,
} from "@graffiti/shared/files/file-types.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { defineHandler } from "void";
import { requireAuth } from "void/auth";

import { hasActivePermission } from "~/server/team/get-active-team";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { addUploadedPdf, addUploadedPhoto } from "~/tools/files/add-file.server";
import { findCopy } from "~/tools/files/find-copy.server";
import { MAX_PREVIEW_BYTES } from "~/tools/files/preview";
import { readUploadParts } from "~/tools/files/preview.server";
import { requireFilesMembership } from "~/tools/files/require-files-team.server";
import { MAX_SAMPLE_BYTES } from "~/tools/files/sample";
import { ZSha256Schema, ZUploadBatchIdSchema } from "~/tools/files/schema";

// What a multipart body holds besides the file: the picture of its first page, what the AI reads, and the form itself.
const FORM_OVERHEAD_BYTES = MAX_PREVIEW_BYTES + MAX_SAMPLE_BYTES + megabytesToBytes(1);

/** Adds one PDF or photo to the files of the uploader's estate: `file`, and with a PDF optionally `preview`, a picture of its first
 * page, `sample`, what the AI reads of it, `text`, its words for search, and
 * `originalSize`, its bytes before the browser made it smaller. `sha256` is of the file as it was picked, and with
 * `refuseCopy` one the estate has already isn't added: the answer is then `copyOf`, the file it has. Files sent with the
 * same `batchId` were picked together, and share a post on home. */
export const POST = defineHandler(async (c) => {
  const user = requireAuth(c);
  const userId = Number(user.id);

  // Before the body is read. `addUploadedPdf` asks again.
  if (!(await hasActivePermission(userId, UPLOAD_FILES))) {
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
    return c.json({ error: UNSUPPORTED_UPLOAD }, 415);
  }

  if (type !== PDF_TYPE && file.size > MAX_PHOTO_BYTES) {
    return c.json({ error: "Photos can be up to 20 MB" }, 413);
  }

  const sha256 = ZSha256Schema.safeParse(body?.sha256).data;
  const upload = {
    name: file.name,
    bytes,
    sha256,
    batchId: ZUploadBatchIdSchema.safeParse(body?.batchId).data,
    refuseCopy: body?.refuseCopy === "1",
  };

  try {
    return c.json(
      type === PDF_TYPE
        ? await addUploadedPdf(userId, {
            ...upload,
            originalSize: readOriginalSize(body?.originalSize),
            ...readUploadParts((name) => body?.[name]),
          })
        : await addUploadedPhoto(userId, { ...upload, type }),
    );
  } catch (error) {
    if (AppError.parseError(error).code === AppErrorCode.ALREADY_EXISTS) {
      const member = await requireFilesMembership(userId, SEE_FILES);
      const copyOf = await findCopy(db, member, sha256 ?? hashBytes(bytes));

      if (copyOf) {
        return c.json({ copyOf });
      }
    }

    return appErrorResponse(c, error);
  }
});

const readOriginalSize = (part: unknown) =>
  typeof part === "string" && /^\d{1,12}$/.test(part) ? Number(part) : undefined;
