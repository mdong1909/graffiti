import { sendMail } from "@graffiti/email/mailer";
import { DocumentSuperDeleteEmailTemplate } from "@graffiti/email/templates/document-super-delete";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { eq } from "drizzle-orm";
import { createElement } from "react";

import { db } from "../../../../db/client";
import { envelopes } from "../../../../db/schema/index";

export interface SendDeleteEmailOptions {
  envelopeId: string;
  reason: string;
}

// Note: Currently only sent by Admin function
export const sendDeleteEmail = async ({ envelopeId, reason }: SendDeleteEmailOptions) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    with: {
      user: {
        columns: {
          id: true,
          email: true,
          name: true,
        },
      },
      documentMeta: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  const isDocumentDeletedEmailEnabled = extractDerivedDocumentEmailSettings(
    envelope.documentMeta,
  ).documentDeleted;

  if (!isDocumentDeletedEmailEnabled) {
    return;
  }

  const { email, name } = envelope.user;

  const assetBaseUrl = getAppUrl() || "http://localhost:3000";

  const template = createElement(DocumentSuperDeleteEmailTemplate, {
    documentName: envelope.title,
    reason,
    assetBaseUrl,
  });

  await sendMail({
    to: {
      address: email,
      name: name || "",
    },
    subject: "Document Deleted!",
    react: template,
  });
};
