import { EnvelopeType } from '@graffiti/db/enums';
import { getEnvelopeById } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { getTeamByUrl } from '@graffiti/lib/server-only/team/get-team';
import { mapSecondaryIdToDocumentId } from '@graffiti/lib/utils/envelope';
import { logDocumentAccess } from '@graffiti/lib/utils/logger';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { defineHandler, defineHead } from 'void';
import type { InferProps } from 'void';

import { redirectNumericDocumentId } from '../../../../../../src/server/document-id-redirect';
import { requireSession } from '../../../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Document logs' }));

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);

  const id = c.req.param('id');
  const teamUrl = c.req.param('teamUrl');

  if (!id || !teamUrl) {
    return c.notFound();
  }

  const redirect = await redirectNumericDocumentId({
    c,
    userId: user.id,
    teamUrl,
    id,
  });

  if (redirect) {
    return redirect;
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
      type: 'envelopeId',
      id,
    },
    type: EnvelopeType.DOCUMENT,
    userId: user.id,
    teamId: team.id,
  }).catch(() => null);

  if (!envelope) {
    return c.notFound();
  }

  logDocumentAccess({
    request: c.req.raw,
    documentId: mapSecondaryIdToDocumentId(envelope.secondaryId),
    userId: user.id,
  });

  return {
    document: {
      id: mapSecondaryIdToDocumentId(envelope.secondaryId),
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
