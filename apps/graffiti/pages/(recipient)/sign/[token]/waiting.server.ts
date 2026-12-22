import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { defineHandler } from "void";
import type { InferProps } from "void";

import { getEnvelopeById } from "~/tools/esignature/documents/get-envelope-by-id.server";
import { formatDocumentPath } from "~/tools/esignature/paths";
import { getDocumentAndSenderByToken } from "~/tools/esignature/signing/get-document-by-token.server";
import { getRecipientByToken } from "~/tools/esignature/signing/get-recipient-by-token.server";

import { getOptionalSessionState } from "../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

  const token = c.req.param("token");

  if (!token) {
    return c.notFound();
  }

  const [document, recipient] = await Promise.all([
    getDocumentAndSenderByToken({ token }).catch(() => null),
    getRecipientByToken({ token }).catch(() => null),
  ]);

  if (!document || !recipient) {
    return c.notFound();
  }

  if (document.status === DocumentStatus.COMPLETED) {
    return c.redirect(`/sign/${token}/complete`);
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
    documentPathForEditing,
  };
});
