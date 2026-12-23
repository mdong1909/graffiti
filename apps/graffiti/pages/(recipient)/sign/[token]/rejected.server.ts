import { SigningStatus } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { findRecipientAccess } from "~/tools/esignature/signing/recipient-access.server";

import { getOptionalSessionState } from "../../../../src/server/require-session";
import { truncateTitle } from "../../../../src/tools/esignature/signing/truncate-title.server";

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

  if (!document) {
    return c.notFound();
  }

  const truncatedTitle = truncateTitle(document.title);

  return {
    isDocumentAccessValid: true,
    truncatedTitle,
    hasRejected: document.recipients[0]?.signingStatus === SigningStatus.REJECTED,
  } as const;
});
