import {
  APP_CONTENT_IMAGE_MIME_TYPES,
  getContentImageUploadSizeLimit,
} from "@graffiti/shared/constants/envelope-content.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { defineHandler } from "void";

import { uploadEnvelopeContentImage } from "~/server/envelope-content/upload-envelope-content-image";
import { appErrorResponse } from "~/server/envelope/app-error-response";
import { requireRouteSession } from "~/server/envelope/route-session";
import { parseUploadFile, parseUploadTeamId, readUploadForm } from "~/server/envelope/upload-form";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { assertRateLimit } from "~/server/rate-limit/rate-limit-middleware";
import { apiFateRateLimit, envelopeContentRateLimit } from "~/server/rate-limit/rate-limits";

/**
 * Attaches an image to an image content from a multipart upload: `teamId` and the image as `file`. Answers
 * `{ content, dataContent }`, or `{ appError }`.
 */
export const POST = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  try {
    const { user, metadata } = requireRouteSession();

    const rateLimitResult = await envelopeContentRateLimit.check({
      ip: metadata.requestMetadata.ipAddress ?? "unknown",
      identifier: String(user.id),
    });

    assertRateLimit(rateLimitResult);

    const form = await readUploadForm(c.req);
    const teamId = parseUploadTeamId(form);
    const file = parseUploadFile(
      form,
      megabytesToBytes(getContentImageUploadSizeLimit()),
      `File cannot be larger than ${getContentImageUploadSizeLimit()}MB`,
    );

    // The declared type is the browser's word only; the bytes are checked while the image is normalised.
    if (!APP_CONTENT_IMAGE_MIME_TYPES.some((accepted) => accepted === file.type)) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: "File must be a PNG, JPEG or WebP image",
      });
    }

    const { content, dataContent } = await uploadEnvelopeContentImage({
      userId: user.id,
      teamId,
      id: {
        type: "envelopeId",
        id: c.req.param("envelopeId") ?? "",
      },
      envelopeContentId: c.req.param("envelopeContentId") ?? "",
      file,
      requestMetadata: metadata,
    });

    return c.json({
      content,
      dataContent: {
        id: dataContent.id,
        metadata: dataContent.metadata,
      },
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
});
