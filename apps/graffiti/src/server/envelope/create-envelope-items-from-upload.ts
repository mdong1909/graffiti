import { db } from '@graffiti/db';
import { envelopeItems } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { UNSAFE_createEnvelopeItems } from '@graffiti/lib/server-only/envelope-item/create-envelope-items';
import { getEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelope-by-id';
import type { SessionUser } from '@graffiti/lib/types/session-user';
import type { ApiRequestMetadata } from '@graffiti/lib/universal/extract-request-metadata';
import { getEnvelopeItemPermissions } from '@graffiti/lib/utils/envelope';
import { asc } from 'drizzle-orm';

type CreateEnvelopeItemsFromUploadOptions = {
  user: SessionUser;
  teamId: number;
  envelopeId: string;
  files: Array<File>;
  metadata: ApiRequestMetadata;
};

/**
 * Adds uploaded PDFs to an envelope the user may reach in the team, as tRPC's `envelope.item.createMany` did: only
 * while its files may change, and within the organisation's envelope item limit.
 */
export const createEnvelopeItemsFromUpload = async ({
  user,
  teamId,
  envelopeId,
  files,
  metadata,
}: CreateEnvelopeItemsFromUploadOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id: {
      type: 'envelopeId',
      id: envelopeId,
    },
    type: null,
    userId: user.id,
    teamId,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      recipients: true,
      envelopeItems: {
        orderBy: asc(envelopeItems.order),
      },
      team: {
        columns: {},
        with: {
          organisation: {
            columns: {},
            with: {
              organisationClaim: true,
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope not found',
    });
  }

  const { canFileBeChanged } = getEnvelopeItemPermissions(envelope, envelope.recipients);

  if (!canFileBeChanged) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Envelope item is not editable',
    });
  }

  const organisationClaim = envelope.team.organisation.organisationClaim;

  const remainingEnvelopeItems = organisationClaim.envelopeItemCount - envelope.envelopeItems.length - files.length;

  if (remainingEnvelopeItems < 0) {
    throw new AppError('ENVELOPE_ITEM_LIMIT_EXCEEDED', {
      message: `You cannot upload more than ${organisationClaim.envelopeItemCount} envelope items`,
      statusCode: 400,
    });
  }

  const result = await UNSAFE_createEnvelopeItems({
    files: files.map((file) => ({
      file,
    })),
    envelope,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    apiRequestMetadata: metadata,
  });

  return result;
};
