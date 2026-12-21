import { EnvelopeType } from '@graffiti/db/enums';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getEnvelopeById } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import { getTeamByUrl } from '@graffiti/lib/server-only/team/get-team';
import type { Context } from 'hono';

type RedirectNumericDocumentIdOptions = {
  c: Context;
  userId: number;
  teamUrl: string;
  id: string;
};

/**
 * Old links use the numeric document ID. Returns a redirect to the same page under the envelope ID,
 * `null` when `id` already is an envelope ID, and a 404 for a document the user cannot see.
 */
export const redirectNumericDocumentId = async ({ c, userId, teamUrl, id }: RedirectNumericDocumentIdOptions) => {
  const documentId = Number(id);

  if (Number.isNaN(documentId)) {
    return null;
  }

  const team = await getTeamByUrl({
    userId,
    teamUrl,
  }).catch(() => null);

  if (!team) {
    return c.notFound();
  }

  const envelope = await getEnvelopeById({
    id: {
      type: 'documentId',
      id: documentId,
    },
    type: EnvelopeType.DOCUMENT,
    userId,
    teamId: team.id,
  }).catch((error_: unknown) => {
    const error = AppError.parseError(error_);

    if (error.code === AppErrorCode.NOT_FOUND) {
      return null;
    }

    throw error_;
  });

  if (!envelope) {
    return c.notFound();
  }

  const url = new URL(c.req.url);

  return c.redirect(url.pathname.replace(`/documents/${id}`, `/documents/${envelope.id}`));
};
