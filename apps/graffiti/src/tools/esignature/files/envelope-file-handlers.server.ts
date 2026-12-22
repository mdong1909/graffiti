import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeItem } from "@graffiti/shared/records/rows.ts";
import { DataContentType } from "@graffiti/shared/types/data-content-meta.ts";
import type { DocumentDataVersion } from "@graffiti/shared/types/document.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, exists } from "drizzle-orm";
import type { Context } from "hono";

import { db } from "../../../../db/client";
import {
  envelopeContents,
  envelopeItems,
  envelopes,
  recipients,
} from "../../../../db/schema/index";
import type { DataContent, DocumentData } from "../../../../db/types";
import { getOptionalSessionState } from "../../../server/require-session";
import { findRecipientAccess } from "../signing/recipient-access.server";
import { getEtag } from "./etag.server";
import { checkEnvelopeFileAccess, handleEnvelopeItemFileRequest } from "./files.helpers.server";

type FileVersion = "signed" | "original" | "pending";

const isPdfVersion = (version: string | undefined): version is "initial" | "current" => {
  return version === "initial" || version === "current";
};

const isFileVersion = (version: string | undefined): version is FileVersion => {
  return version === "signed" || version === "original" || version === "pending";
};

const hasTokenAccessToEnvelope = (token: string) => {
  return token.startsWith("qr_")
    ? eq(envelopes.qrToken, token)
    : exists(
        db
          .select({ id: recipients.id })
          .from(recipients)
          .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.token, token))),
      );
};

const findEnvelopeItemByToken = async (options: { token: string; envelopeItemId: string }) => {
  const { token, envelopeItemId } = options;

  return await db.query.envelopeItems.findFirst({
    where: (items) =>
      and(
        eq(items.id, envelopeItemId),
        exists(
          db
            .select({ id: envelopes.id })
            .from(envelopes)
            .where(and(eq(envelopes.id, items.envelopeId), hasTokenAccessToEnvelope(token))),
        ),
      ),
    with: {
      envelope: true,
      documentData: true,
    },
  });
};

/**
 * Whether the person at this browser may open what a token points to. A QR token is on the finished document for anyone
 * to check it with; a recipient's link also asks for the account of someone who has one.
 */
const isTokenUsableByViewer = async (token: string) => {
  if (token.startsWith("qr_")) {
    return true;
  }

  const recipient = await findRecipientAccess({
    token,
    viewerId: getOptionalSessionState()?.user.id,
  });

  return recipient?.access === "ALLOWED";
};

/**
 * Serves an envelope item's PDF to a signed-in team member.
 */
export const handleSessionEnvelopeItemFile = async (
  c: Context,
  options: {
    envelopeId: string;
    envelopeItemId: string;
    version: string | undefined;
    isDownload: boolean;
  },
) => {
  const { envelopeId, envelopeItemId, isDownload } = options;

  const version = options.version ?? "signed";

  if (!isFileVersion(version)) {
    return c.json({ error: "Invalid version" }, 400);
  }

  const session = getOptionalSessionState();

  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      envelopeItems: {
        where: eq(envelopeItems.id, envelopeItemId),
        with: {
          documentData: true,
        },
      },
      recipients: {
        columns: {
          role: true,
          signingStatus: true,
        },
      },
    },
  });

  if (!envelope) {
    return c.json({ error: "Envelope not found" }, 404);
  }

  const [envelopeItem] = envelope.envelopeItems;

  if (!envelopeItem) {
    return c.json({ error: "Envelope item not found" }, 404);
  }

  const hasAccess = await checkEnvelopeFileAccess({
    userId: session.user.id,
    teamId: envelope.teamId,
  });

  if (!hasAccess) {
    return c.json(
      { error: "User does not have access to the team that this envelope is associated with" },
      403,
    );
  }

  if (!envelopeItem.documentData) {
    return c.json({ error: "Document data not found" }, 404);
  }

  if (!isDownload) {
    return await handleEnvelopeItemFileRequest({
      title: envelopeItem.title,
      status: envelope.status,
      documentData: envelopeItem.documentData,
      version: "signed",
      isDownload: false,
      context: c,
    });
  }

  const baseOptions = {
    title: envelopeItem.title,
    documentData: envelopeItem.documentData,
    isDownload: true,
    context: c,
  } as const;

  if (version === "pending") {
    return await handleEnvelopeItemFileRequest({
      ...baseOptions,
      version,
      envelopeItemId: envelopeItem.id,
      envelope,
    }).catch((error: unknown) => {
      if (!(error instanceof AppError)) {
        throw error;
      }

      const { status, body } = AppError.toRestAPIError(error);

      return c.json({ error: body.message, code: error.code }, status);
    });
  }

  return await handleEnvelopeItemFileRequest({
    ...baseOptions,
    version,
    status: envelope.status,
  });
};

/**
 * Serves an envelope item's PDF to the holder of a recipient or QR token.
 */
export const handleTokenEnvelopeItemFile = async (
  c: Context,
  options: {
    token: string;
    envelopeItemId: string;
    version: string | undefined;
    isDownload: boolean;
  },
) => {
  const { token, envelopeItemId, isDownload } = options;

  const version = options.version ?? "signed";

  if (version !== "signed" && version !== "original") {
    return c.json({ error: "Invalid version" }, 400);
  }

  const envelopeItem = await findEnvelopeItemByToken({
    token,
    envelopeItemId,
  });

  if (!envelopeItem || !(await isTokenUsableByViewer(token))) {
    return c.json({ error: "Envelope item not found" }, 404);
  }

  if (!envelopeItem.documentData) {
    return c.json({ error: "Document data not found" }, 404);
  }

  return await handleEnvelopeItemFileRequest({
    title: envelopeItem.title,
    status: envelopeItem.envelope.status,
    documentData: envelopeItem.documentData,
    version: isDownload ? version : "signed",
    isDownload,
    context: c,
  });
};

type EnvelopeItemPdfOptions = {
  c: Context;
  envelopeItem: EnvelopeItem & {
    documentData: DocumentData;
  };
  version: DocumentDataVersion;
};

// Hard cached by documentDataId, which changes whenever the document does.
const respondWithEnvelopeItemPdf = async ({ c, envelopeItem, version }: EnvelopeItemPdfOptions) => {
  const documentDataToUse =
    version === "current" ? envelopeItem.documentData.data : envelopeItem.documentData.initialData;

  const etag = getEtag(documentDataToUse);

  if (c.req.header("If-None-Match") === etag) {
    return c.body(null, 304);
  }

  const file = await getFileServerSide({
    data: documentDataToUse,
  }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return c.json({ error: "Not found" }, 404);
  }

  c.header("Content-Type", "application/pdf");
  c.header("ETag", etag);
  c.header("Cache-Control", "private, max-age=31536000, immutable");

  return c.body(toArrayBufferBytes(file));
};

export const handleSessionEnvelopeItemPdf = async (
  c: Context,
  options: {
    envelopeId: string;
    envelopeItemId: string;
    documentDataId: string;
    version: string | undefined;
  },
) => {
  const { envelopeId, envelopeItemId, documentDataId, version } = options;

  if (!isPdfVersion(version)) {
    return c.json({ error: "Not found" }, 404);
  }

  const session = getOptionalSessionState();

  if (!session) {
    return c.json({ error: "Not found" }, 404);
  }

  const envelopeItem = await db.query.envelopeItems.findFirst({
    where: and(
      eq(envelopeItems.id, envelopeItemId),
      eq(envelopeItems.envelopeId, envelopeId),
      eq(envelopeItems.documentDataId, documentDataId),
    ),
    with: {
      documentData: true,
      envelope: {
        columns: {
          id: true,
          type: true,
          teamId: true,
          templateType: true,
        },
      },
    },
  });

  if (!envelopeItem) {
    return c.json({ error: "Not found" }, 404);
  }

  const hasAccess = await checkEnvelopeFileAccess({
    userId: session.user.id,
    teamId: envelopeItem.envelope.teamId,
  });

  if (!hasAccess) {
    return c.json({ error: "Not found" }, 404);
  }

  return await respondWithEnvelopeItemPdf({
    c,
    envelopeItem,
    version,
  });
};

export const handleTokenEnvelopeItemPdf = async (
  c: Context,
  options: {
    token: string;
    envelopeId: string;
    envelopeItemId: string;
    documentDataId: string;
    version: string | undefined;
  },
) => {
  const { token, envelopeId, envelopeItemId, documentDataId, version } = options;

  if (!isPdfVersion(version)) {
    return c.json({ error: "Not found" }, 404);
  }

  const envelopeItem = await db.query.envelopeItems.findFirst({
    where: (items) =>
      and(
        eq(items.id, envelopeItemId),
        eq(items.documentDataId, documentDataId),
        exists(
          db
            .select({ id: envelopes.id })
            .from(envelopes)
            .where(
              and(
                eq(envelopes.id, envelopeId),
                eq(envelopes.id, items.envelopeId),
                hasTokenAccessToEnvelope(token),
              ),
            ),
        ),
      ),
    with: {
      documentData: true,
    },
  });

  if (!envelopeItem || !(await isTokenUsableByViewer(token))) {
    return c.json({ error: "Not found" }, 404);
  }

  return await respondWithEnvelopeItemPdf({
    c,
    envelopeItem,
    version,
  });
};

// Data contents are immutable, so the response is hard cached. The content type comes from the stored
// metadata and is never sniffed.
const respondWithDataContentImage = async (c: Context, dataContent: DataContent) => {
  if (dataContent.metadata.type !== DataContentType.IMAGE) {
    return c.json({ error: "Not found" }, 404);
  }

  const etag = getEtag(dataContent.data);

  if (c.req.header("If-None-Match") === etag) {
    return c.body(null, 304);
  }

  const file = await getFileServerSide({
    data: dataContent.data,
  }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return c.json({ error: "Not found" }, 404);
  }

  c.header("Content-Type", dataContent.metadata.mimeType);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("ETag", etag);
  c.header("Cache-Control", "private, max-age=31536000, immutable");

  return c.body(toArrayBufferBytes(file));
};

export const handleSessionDataContentImage = async (
  c: Context,
  options: { envelopeId: string; dataContentId: string },
) => {
  const { envelopeId, dataContentId } = options;

  const session = getOptionalSessionState();

  if (!session) {
    return c.json({ error: "Not found" }, 404);
  }

  const envelopeContent = await db.query.envelopeContents.findFirst({
    where: and(
      eq(envelopeContents.envelopeId, envelopeId),
      eq(envelopeContents.dataContentId, dataContentId),
    ),
    with: {
      dataContent: true,
      envelope: {
        columns: {
          teamId: true,
          type: true,
          templateType: true,
        },
      },
    },
  });

  if (!envelopeContent?.dataContent) {
    return c.json({ error: "Not found" }, 404);
  }

  const { dataContent, envelope } = envelopeContent;

  const hasAccess = await checkEnvelopeFileAccess({
    userId: session.user.id,
    teamId: envelope.teamId,
  });

  if (!hasAccess) {
    return c.json({ error: "Not found" }, 404);
  }

  return await respondWithDataContentImage(c, dataContent);
};

export const handleTokenDataContentImage = async (
  c: Context,
  options: { token: string; envelopeId: string; dataContentId: string },
) => {
  const { token, envelopeId, dataContentId } = options;

  // The token must grant access to the envelope the data content is attached to.
  const envelopeContent = await db.query.envelopeContents.findFirst({
    where: and(
      eq(envelopeContents.envelopeId, envelopeId),
      eq(envelopeContents.dataContentId, dataContentId),
      exists(
        db
          .select({ id: envelopes.id })
          .from(envelopes)
          .where(and(eq(envelopes.id, envelopeId), hasTokenAccessToEnvelope(token))),
      ),
    ),
    with: {
      dataContent: true,
    },
  });

  if (!envelopeContent?.dataContent || !(await isTokenUsableByViewer(token))) {
    return c.json({ error: "Not found" }, 404);
  }

  return await respondWithDataContentImage(c, envelopeContent.dataContent);
};
