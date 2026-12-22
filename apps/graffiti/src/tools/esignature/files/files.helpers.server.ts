import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type { RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import contentDisposition from "content-disposition";
import { and, asc, eq } from "drizzle-orm";
import type { Context } from "hono";
import { match } from "ts-pattern";

import { db } from "../../../../db/client";
import { envelopeContents, fields as fieldsTable } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";
import { generatePartialSignedPdf } from "../pdf/generate-partial-signed-pdf.server";
import { getEtag } from "./etag.server";

type DocumentDataInput = {
  data: string;
  initialData: string;
};

type EnvelopeForPendingDownload = {
  id: string;
  status: DocumentStatus;
  recipients: Array<{
    role: RecipientRole;
    signingStatus: SigningStatus;
  }>;
};

/**
 * Options shape varies by `version`:
 * - `signed` / `original`: serves stored bytes; only needs envelope `status` for cache headers.
 * - `pending`: generates a fresh PDF with currently-inserted fields burned in; needs the
 *   full envelope (id, status, recipients) plus envelopeItemId to query fields.
 */
type HandleEnvelopeItemFileRequestOptions = {
  title: string;
  documentData: DocumentDataInput;
  isDownload: boolean;
  context: Context;
} & (
  | {
      version: "signed" | "original";
      status: DocumentStatus;
    }
  | {
      version: "pending";
      envelopeItemId: string;
      envelope: EnvelopeForPendingDownload;
    }
);

/**
 * Single entry point for envelope item file requests (view and download).
 *
 * Dispatches on `version`:
 * - `signed` / `original`: returns the stored PDF bytes as-is.
 * - `pending`: generates an on-demand PDF with all currently-inserted fields burned in.
 */
export const handleEnvelopeItemFileRequest = async (
  options: HandleEnvelopeItemFileRequestOptions,
) => {
  if (options.version === "pending") {
    return handlePendingFileRequest(options);
  }

  return handleStaticFileRequest(options);
};

type StaticFileRequestOptions = Extract<
  HandleEnvelopeItemFileRequestOptions,
  { version: "signed" | "original" }
>;

const handleStaticFileRequest = async ({
  title,
  status,
  documentData,
  version,
  isDownload,
  context: c,
}: StaticFileRequestOptions) => {
  const documentDataToUse = version === "signed" ? documentData.data : documentData.initialData;

  const etag = getEtag(documentDataToUse);

  if (c.req.header("If-None-Match") === etag && !isDownload) {
    return c.body(null, 304);
  }

  const file = await getFileServerSide({
    data: documentDataToUse,
  }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return c.json({ error: "File not found" }, 404);
  }

  c.header("Content-Type", "application/pdf");
  c.header("ETag", etag);

  if (!isDownload) {
    if (status === DocumentStatus.COMPLETED) {
      c.header("Cache-Control", "public, max-age=31536000, immutable");
    } else {
      c.header("Cache-Control", "public, max-age=0, must-revalidate");
    }
  }

  if (isDownload) {
    // Generate filename following the pattern from envelope-download-dialog.tsx
    const baseTitle = removePdfExtension(title);
    const suffix = version === "signed" ? "_signed.pdf" : ".pdf";
    const filename = `${baseTitle}${suffix}`;

    c.header("Content-Disposition", contentDisposition(filename));

    // For downloads, prevent caching to ensure fresh data
    c.header("Cache-Control", "no-cache, no-store, must-revalidate");
    c.header("Pragma", "no-cache");
    c.header("Expires", "0");
  }

  return c.body(toArrayBufferBytes(file));
};

type PendingFileRequestOptions = Extract<
  HandleEnvelopeItemFileRequestOptions,
  { version: "pending" }
>;

const handlePendingFileRequest = async ({
  title,
  envelopeItemId,
  envelope,
  documentData,
  context: c,
}: PendingFileRequestOptions) => {
  if (envelope.status !== DocumentStatus.PENDING) {
    const errorCode = match(envelope.status)
      .with(DocumentStatus.DRAFT, () => AppErrorCode.ENVELOPE_DRAFT)
      .with(DocumentStatus.COMPLETED, () => AppErrorCode.ENVELOPE_COMPLETED)
      .with(DocumentStatus.REJECTED, () => AppErrorCode.ENVELOPE_REJECTED)
      .otherwise(() => AppErrorCode.INVALID_REQUEST);

    throw new AppError(errorCode, {
      message: `Envelope ${envelope.id} must be pending to download a partially signed PDF`,
      statusCode: 400,
    });
  }

  const fields = await db.query.fields.findMany({
    where: and(eq(fieldsTable.envelopeItemId, envelopeItemId), eq(fieldsTable.inserted, true)),
    with: {
      signature: true,
    },
    orderBy: asc(fieldsTable.id),
  });

  const etag = getEtag(
    JSON.stringify({
      envelopeStatus: envelope.status,
      fields: fields.map((field) => ({
        id: field.id,
        customText: field.customText,
        signatureId: field.signature?.id ?? null,
        signatureCreated: field.signature?.created ?? null,
      })),
    }),
  );

  if (c.req.header("If-None-Match") === etag) {
    c.header("ETag", etag);
    c.header("Cache-Control", "no-store, private");

    return c.body(null, 304);
  }

  const file = await getFileServerSide({
    data: documentData.initialData,
  }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return c.json({ error: "File not found" }, 404);
  }

  const contents = await db.query.envelopeContents.findMany({
    where: eq(envelopeContents.envelopeItemId, envelopeItemId),
  });

  const pdf = await generatePartialSignedPdf({
    pdfData: file,
    fields,
    contents,
  });

  logger.info({
    source: "pendingPdfDownload",
    envelopeId: envelope.id,
    envelopeItemId,
    insertedFieldCount: fields.length,
    etag,
  });

  c.header("Content-Type", "application/pdf");
  c.header("Cache-Control", "no-store, private");
  c.header("ETag", etag);

  const baseTitle = removePdfExtension(title);
  const filename = `${baseTitle}_pending.pdf`;

  c.header("Content-Disposition", contentDisposition(filename));

  return c.body(toArrayBufferBytes(pdf));
};

type CheckEnvelopeFileAccessOptions = {
  userId: number;
  teamId: number;
};

/**
 * Whether the user may see the documents of the team that owns the envelope.
 */
export const checkEnvelopeFileAccess = async ({
  userId,
  teamId,
}: CheckEnvelopeFileAccessOptions): Promise<boolean> => {
  const team = await getTeamById({ userId, teamId }).catch(() => null);

  return team !== null && hasPermission(team.currentTeamRole, "esignature.view");
};
