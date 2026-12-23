import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getEnvelopeById } from "~/tools/esignature/documents/get-envelope-by-id.server";
import { formatDocumentPath } from "~/tools/esignature/paths";
import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { findRecipientAccess } from "~/tools/esignature/signing/recipient-access.server";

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

  let isOwnerOrTeamMember = false;

  if (user) {
    isOwnerOrTeamMember = await getEnvelopeById({
      id: {
        type: "envelopeId",
        id: document.envelopeId,
      },
      type: EnvelopeType.DOCUMENT,
      userId: user.id,
      teamId: document.teamId ?? undefined,
      permission: "esignature.view",
    })
      .then((envelope) => !!envelope)
      .catch(() => false);
  }

  const documentPathForEditing = isOwnerOrTeamMember
    ? formatDocumentPath(document.envelopeId)
    : null;

  return {
    isDocumentAccessValid: true,
    documentPathForEditing,
  } as const;
});
