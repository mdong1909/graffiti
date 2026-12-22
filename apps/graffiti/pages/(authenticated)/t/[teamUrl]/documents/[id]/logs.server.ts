import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { logDocumentAccess } from "@graffiti/shared/utils/logger.ts";
import { formatDocumentsPath } from "@graffiti/shared/utils/teams.ts";
import { defineHandler, defineHead } from "void";
import type { InferProps } from "void";

import { getTeamByUrl } from "~/server/team/get-team";
import { getEnvelopeById } from "~/tools/esignature/documents/get-envelope-by-id.server";

import { requireSession } from "../../../../../../src/server/require-session";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Document logs" }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const id = c.req.param("id");
  const teamUrl = c.req.param("teamUrl");

  if (!id || !teamUrl) {
    return c.notFound();
  }

  const team = await getTeamByUrl({
    userId: user.id,
    teamUrl,
  }).catch(() => null);

  if (!team) {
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
    documentRootPath: formatDocumentsPath(team.url),
    userId: user.id,
  };
});
