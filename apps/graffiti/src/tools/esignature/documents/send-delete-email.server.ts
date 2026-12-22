import { sendMail } from "@graffiti/email/mailer";
import { DocumentSuperDeleteEmailTemplate } from "@graffiti/email/templates/document-super-delete";
import { getAppUrl } from "@graffiti/shared/constants/app.ts";
import type { DocumentMeta, Envelope, User } from "@graffiti/shared/records/rows.ts";
import { extractDerivedDocumentEmailSettings } from "@graffiti/shared/types/document-email.ts";
import { createElement } from "react";

type SendDeleteEmailOptions = {
  envelope: Pick<Envelope, "title"> & {
    user: Pick<User, "email" | "name">;
    documentMeta: DocumentMeta | null;
  };
  reason: string;
};

export const sendDeleteEmail = async ({ envelope, reason }: SendDeleteEmailOptions) => {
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
