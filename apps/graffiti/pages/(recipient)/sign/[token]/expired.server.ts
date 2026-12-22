import { loadRecipientBrandingByTeamId } from "@graffiti/lib/server-only/branding/load-recipient-branding";
import { getDocumentAndSenderByToken } from "@graffiti/lib/server-only/document/get-document-by-token";
import { isRecipientAuthorized } from "@graffiti/lib/server-only/document/is-recipient-authorized";
import { getRecipientByToken } from "@graffiti/lib/server-only/recipient/get-recipient-by-token";
import { defineHandler } from "void";
import type { InferProps } from "void";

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

  const branding = await loadRecipientBrandingByTeamId({ teamId: document.teamId });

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
      branding,
    };
  }

  return {
    isDocumentAccessValid: false,
    recipientEmail,
    branding,
  };
});
