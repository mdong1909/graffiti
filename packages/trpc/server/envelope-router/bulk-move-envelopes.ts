import { db } from '@graffiti/db';
import { envelopes, folders } from '@graffiti/db/schema';
import { TEAM_DOCUMENT_VISIBILITY_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { getMultipleEnvelopeWhere } from '@graffiti/lib/server-only/envelope/get-envelopes-by-ids';
import { and, eq, inArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZBulkMoveEnvelopesRequestSchema, ZBulkMoveEnvelopesResponseSchema } from './bulk-move-envelopes.types';

export const bulkMoveEnvelopesRoute = authenticatedProcedure
  .input(ZBulkMoveEnvelopesRequestSchema)
  .output(ZBulkMoveEnvelopesResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { teamId, user } = ctx;
    const { envelopeIds, envelopeType, folderId } = input;

    ctx.logger.info({
      input: {
        envelopeIds,
        envelopeType,
        folderId,
      },
    });

    // Build the where input for the update query.
    const { envelopeWhere, team } = await getMultipleEnvelopeWhere({
      ids: {
        type: 'envelopeId',
        ids: envelopeIds,
      },
      userId: user.id,
      teamId,
      type: envelopeType,
    });

    // Validate folder access if moving to a folder (not root).
    if (folderId) {
      // The user's membership of the team was already validated by the envelope condition above.
      const folder = await db.query.folders.findFirst({
        where: and(
          eq(folders.id, folderId),
          eq(folders.teamId, team.id),
          eq(folders.type, envelopeType),
          inArray(folders.visibility, TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole]),
        ),
      });

      if (!folder) {
        throw new AppError(AppErrorCode.NOT_FOUND, {
          message: 'Folder not found or access denied',
        });
      }
    }

    const movedEnvelopes = await db
      .update(envelopes)
      .set({
        folderId,
      })
      .where(envelopeWhere)
      .returning({ id: envelopes.id });

    return {
      movedCount: movedEnvelopes.length,
    };
  });
