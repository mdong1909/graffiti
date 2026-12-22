import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { logDocumentAccess } from "@graffiti/shared/utils/logger.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { getEnvelopeById } from "~/tools/esignature/documents/get-envelope-by-id.server";

import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document logs" }));

export const loader = defineHandler(async (c) => {
  const { user, team } = await requirePermission(c, "esignature.view");

  const id = c.req.param("id");

  if (!id) {
    return c.notFound();
  }

  const envelope = await getEnvelopeById({
    id: {
      type: "envelopeId",
      id,
    },
    type: EnvelopeType.DOCUMENT,
    userId: user.id,
    teamId: team.id,
    permission: "esignature.view",
  }).catch(() => null);

  if (!envelope) {
    return c.notFound();
  }

  logDocumentAccess({
    request: c.req.raw,
    envelopeId: envelope.id,
    userId: user.id,
  });

  return {
    document: {
      envelopeId: envelope.id,
      title: envelope.title,
      status: envelope.status,
      user: {
        name: envelope.user.name,
        email: envelope.user.email,
      },
      createdAt: envelope.createdAt,
      updatedAt: envelope.updatedAt,
      documentMeta: envelope.documentMeta,
    },
    recipients: envelope.recipients.map((recipient) => ({
      id: recipient.id,
      email: recipient.email,
      name: recipient.name,
      role: recipient.role,
    })),
    userId: user.id,
  };
});
