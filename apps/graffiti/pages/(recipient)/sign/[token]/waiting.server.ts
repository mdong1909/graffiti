import { DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import type { Team } from '@graffiti/db/types';
import { loadRecipientBrandingByTeamId } from '@graffiti/lib/server-only/branding/load-recipient-branding';
import { getDocumentAndSenderByToken } from '@graffiti/lib/server-only/document/get-document-by-token';
import { getEnvelopeById } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { getRecipientByToken } from '@graffiti/lib/server-only/recipient/get-recipient-by-token';
import { getTeamById } from '@graffiti/lib/server-only/team/get-team';
import { formatDocumentsPath } from '@graffiti/lib/utils/teams';
import { defineHandler } from 'void';
import type { InferProps } from 'void';

import { getOptionalSessionState } from '../../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const user = getOptionalSessionState()?.user;

  const token = c.req.param('token');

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

  let team: Team | null = null;

  if (user) {
    isOwnerOrTeamMember = await getEnvelopeById({
      id: {
        type: 'envelopeId',
        id: document.envelopeId,
      },
      type: EnvelopeType.DOCUMENT,
      userId: user.id,
      teamId: document.teamId ?? undefined,
    })
      .then((envelope) => !!envelope)
      .catch(() => false);

    if (document.teamId) {
      team = await getTeamById({
        userId: user.id,
        teamId: document.teamId,
      });
    }
  }

  const documentPathForEditing =
    isOwnerOrTeamMember && team ? formatDocumentsPath(team.url) + '/' + document.envelopeId : null;

  const branding = await loadRecipientBrandingByTeamId({ teamId: document.teamId });

  return {
    documentPathForEditing,
    branding,
  };
});
