import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentByToken } from "~/tools/esignature/signing/get-document-by-token.server";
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

  const document = await getDocumentByToken({
    token,
  }).catch(() => null);

  if (!document) {
    return c.notFound();
  }

  const { title, envelopeItem, signingStatus } = document;

  return {
    isDocumentAccessValid: true,
    token,
    title,
    envelopeItem,
    signingStatus,
  } as const;
});
