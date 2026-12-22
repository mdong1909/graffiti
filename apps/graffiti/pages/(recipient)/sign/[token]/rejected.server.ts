import { FieldType } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentAndSenderByToken } from "~/server/document/get-document-by-token";
import { isRecipientAuthorized } from "~/server/document/is-recipient-authorized";
import { getFieldsForToken } from "~/server/field/get-fields-for-token";
import { getRecipientByToken } from "~/server/recipient/get-recipient-by-token";

import { getOptionalSessionState } from "../../../../src/server/require-session";
import { truncateTitle } from "../../../../src/utils/truncate-title";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

  const token = c.req.param("token");

  if (!token) {
    return c.notFound();
  }

  const document = await getDocumentAndSenderByToken({
    token,
    requireAccessAuth: false,
  }).catch(() => null);

  if (!document) {
    return c.notFound();
  }

  const truncatedTitle = truncateTitle(document.title);

  const [fields, recipient] = await Promise.all([
    getFieldsForToken({ token }),
    getRecipientByToken({ token }).catch(() => null),
  ]);

  if (!recipient) {
    return c.notFound();
  }

  const isDocumentAccessValid = await isRecipientAuthorized({
    type: "ACCESS",
    documentAuthOptions: document.authOptions,
    recipient,
    userId: user?.id,
  });

  const recipientReference =
    recipient.name ||
    fields.find((field) => field.type === FieldType.NAME)?.customText ||
    recipient.email;

  if (isDocumentAccessValid) {
    return {
      isDocumentAccessValid: true,
      recipientReference,
      truncatedTitle,
    };
  }

  // Don't leak data if access is denied.
  return {
    isDocumentAccessValid: false,
    recipientReference,
  };
});
