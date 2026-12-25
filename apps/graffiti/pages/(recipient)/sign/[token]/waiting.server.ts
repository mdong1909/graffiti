import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getEnvelopeById } from "~/tools/esignature/documents/get-envelope-by-id.server";
import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { findRecipientAccess } from "~/tools/esignature/signing/recipient-access.server";
import { formatFilePath } from "~/tools/files/paths";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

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

  const document = await getDocumentAndSenderByToken({ token }).catch(() => null);

  if (!document) {
    return c.notFound();
  }

  if (document.status === DocumentStatus.COMPLETED) {
    return c.redirect(`/sign/${token}/complete`);
  }

  if (document.status === DocumentStatus.CANCELLED) {
    return c.redirect(`/sign/${token}`);
  }

  let documentPathForEditing: string | null = null;

  if (user) {
    documentPathForEditing = await getEnvelopeById({
      id: {
        type: "envelopeId",
        id: document.envelopeId,
      },
      userId: user.id,
      teamId: document.teamId ?? undefined,
      permission: "esignature.view",
    })
      .then(({ envelopeItems }) => formatFilePath(envelopeItems[0].fileId))
      .catch(() => null);
  }

  return {
    isDocumentAccessValid: true,
    documentPathForEditing,
  } as const;
});
