import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { getRecipientByToken } from "~/tools/esignature/signing/get-recipient-by-token.server";
import { isRecipientAuthorized } from "~/tools/esignature/signing/is-recipient-authorized.server";

import { getOptionalSessionState } from "../../../../src/server/require-session";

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

  const title = document.title;

  const recipient = await getRecipientByToken({ token }).catch(() => null);

  if (!recipient) {
    return c.notFound();
  }

  const isDocumentAccessValid = await isRecipientAuthorized({
    type: "ACCESS",
    documentAuthOptions: document.authOptions,
    recipient,
    userId: user?.id,
  });

  const recipientEmail = recipient.email;

  if (isDocumentAccessValid) {
    return {
      isDocumentAccessValid: true,
      recipientEmail,
      title,
    };
  }

  return {
    isDocumentAccessValid: false,
    recipientEmail,
  };
});
