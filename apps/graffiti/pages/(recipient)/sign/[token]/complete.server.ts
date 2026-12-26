import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { getRecipientByToken } from "~/tools/esignature/signing/get-recipient-by-token.server";
import { getSigningStatusByToken } from "~/tools/esignature/signing/get-signing-status-by-token.server";
import { findRecipientAccess } from "~/tools/esignature/signing/recipient-access.server";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const token = c.req.param("token");

  if (!token) {
    return c.notFound();
  }

  const access = (
    await findRecipientAccess({
      token,
      viewerId: getOptionalSessionState()?.user.id,
    })
  )?.access;

  if (!access) {
    return c.notFound();
  }

  if (access !== "ALLOWED") {
    return {
      isDocumentAccessValid: false,
      reason: access,
    } as const;
  }

  const document = await getDocumentAndSenderByToken({
    token,
  }).catch(() => null);

  if (!document || !document.documentData) {
    return c.notFound();
  }

  const recipient = await getRecipientByToken({ token }).catch(() => null);

  if (!recipient) {
    return c.notFound();
  }

  const signingStatus = await getSigningStatusByToken({ token });

  const returnToHomePath = "/";

  return {
    isDocumentAccessValid: true,
    document,
    recipient,
    signingStatus,
    returnToHomePath,
  } as const;
});
