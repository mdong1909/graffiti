import { db } from "@db/client";
import { envelopeItems } from "@db/schema/index";
import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZDocumentTitleSchema } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { getEnvelopeItemPermissions } from "@graffiti/shared/utils/envelope.ts";
import { asc } from "drizzle-orm";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { appErrorResponse } from "~/tools/esignature/documents/app-error-response.server";
import { assertEnvelopeMutable } from "~/tools/esignature/documents/assert-envelope-mutable.server";
import { getEnvelopeWhere } from "~/tools/esignature/documents/get-envelope-by-id.server";
import { UNSAFE_replaceEnvelopeItemPdf } from "~/tools/esignature/documents/replace-envelope-item-pdf.server";
import { requireRouteSession } from "~/tools/esignature/documents/route-session.server";
import {
  parseUploadFile,
  parseUploadTeamId,
  readUploadForm,
} from "~/tools/esignature/files/upload-form.server";

/**
 * Replaces an envelope item's PDF from a multipart upload: `teamId`, the PDF as `file` and an optional new `title`.
 * Answers `{ data, fields, contents }` (`fields` and `contents` only when the replacement changed them), or
 * `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();
    const form = await readUploadForm(c.req);
    const teamId = parseUploadTeamId(form);
    const file = parseUploadFile(
      form,
      megabytesToBytes(getDocumentUploadSizeLimit()),
      `File cannot be larger than ${getDocumentUploadSizeLimit()}MB`,
    );
    const title = parseTitle(form.get("title"));

    const envelopeId = c.req.param("envelopeId") ?? "";
    const envelopeItemId = c.req.param("envelopeItemId") ?? "";

    const { envelopeWhere } = await getEnvelopeWhere({
      id: {
        type: "envelopeId",
        id: envelopeId,
      },
      type: null,
      userId: user.id,
      teamId,
      permission: "esignature.send",
    });

    const envelope = await db.query.envelopes.findFirst({
      where: envelopeWhere,
      with: {
        recipients: true,
        envelopeItems: {
          orderBy: asc(envelopeItems.order),
        },
      },
    });

    if (!envelope) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope not found",
      });
    }

    await assertEnvelopeMutable(envelope);

    const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

    if (!canFileBeChanged) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Envelope item is not editable",
      });
    }

    const envelopeItem = envelope.envelopeItems.find((item) => item.id === envelopeItemId);

    if (!envelopeItem) {
      throw new AppError(AppErrorCode.NOT_FOUND, {
        message: "Envelope item not found",
      });
    }

    const { updatedItem, fields, contents } = await UNSAFE_replaceEnvelopeItemPdf({
      envelope,
      recipients: envelope.recipients,
      envelopeItemId,
      oldDocumentDataId: envelopeItem.documentDataId,
      data: {
        file,
        title,
      },
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      apiRequestMetadata: metadata,
    });

    return c.json({
      data: updatedItem,
      fields,
      contents,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});

const parseTitle = (value: FormDataEntryValue | null): string | undefined => {
  if (value === null) {
    return undefined;
  }

  const title = ZDocumentTitleSchema.safeParse(value);

  if (!title.success) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: title.error.message,
    });
  }

  return title.data;
};
