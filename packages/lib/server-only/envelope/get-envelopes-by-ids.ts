import { db } from '@graffiti/db';
import type { DocumentVisibility, EnvelopeType } from '@graffiti/db/enums';
import { envelopeItems, envelopes, recipients, users } from '@graffiti/db/schema';
import type { SQL } from 'drizzle-orm';
import { and, asc, eq, inArray, or } from 'drizzle-orm';

import { TEAM_DOCUMENT_VISIBILITY_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { EnvelopeIdsOptions } from '../../utils/envelope';
import { unsafeBuildEnvelopeIdsQuery } from '../../utils/envelope';
import { logger } from '../../utils/logger';
import { getTeamById } from '../team/get-team';

export type GetEnvelopesByIdsOptions = {
  /**
   * The envelope IDs to fetch with their type.
   */
  ids: EnvelopeIdsOptions;

  /**
   * The user ID who has been authenticated.
   */
  userId: number;

  /**
   * The unvalidated team ID from the request.
   */
  teamId: number;

  /**
   * The type of envelope to get.
   *
   * Set to null to bypass check.
   */
  type: EnvelopeType | null;
};

/**
 * Fetches multiple envelopes by their IDs with proper access control.
 *
 * Only returns envelopes that the user has valid access to based on:
 * 1. Document ownership (userId matches)
 * 2. Team membership with appropriate visibility level
 * 3. Team email ownership
 *
 * NOTE: Be extremely careful when modifying this function. Needs at minimum two reviewers to approve any changes.
 */
const unsafeBuildEnvelopeIdsCondition = (ids: EnvelopeIdsOptions, type: EnvelopeType | null) => {
  const query: { id?: { in: Array<string> }; type?: EnvelopeType; secondaryId?: { in: Array<string> } } =
    unsafeBuildEnvelopeIdsQuery(ids, type);

  return and(
    query.id ? inArray(envelopes.id, query.id.in) : undefined,
    query.type ? eq(envelopes.type, query.type) : undefined,
    query.secondaryId ? inArray(envelopes.secondaryId, query.secondaryId.in) : undefined,
  );
};

export const getEnvelopesByIds = async ({ ids, userId, teamId, type }: GetEnvelopesByIdsOptions) => {
  const { envelopeWhere } = await getMultipleEnvelopeWhere({
    ids,
    userId,
    teamId,
    type,
  });

  const foundEnvelopes = await db.query.envelopes.findMany({
    where: envelopeWhere,
    with: {
      envelopeItems: {
        with: {
          documentData: true,
        },
        orderBy: asc(envelopeItems.order),
      },
      folder: true,
      documentMeta: true,
      user: {
        columns: {
          id: true,
          name: true,
          email: true,
        },
      },
      recipients: {
        orderBy: asc(recipients.id),
      },
      fields: true,
      contents: true,
      team: {
        columns: {
          id: true,
          url: true,
        },
      },
    },
  });

  return foundEnvelopes.map((envelope) => ({
    ...envelope,
    user: {
      id: envelope.user.id,
      name: envelope.user.name || '',
      email: envelope.user.email,
    },
  }));
};

export type GetEnvelopesByIdsResponse = Awaited<ReturnType<typeof getEnvelopesByIds>>;

export type GetMultipleEnvelopeWhereInputOptions = {
  /**
   * The envelope IDs to fetch with their type.
   */
  ids: EnvelopeIdsOptions;

  /**
   * The user ID who has been authenticated.
   */
  userId: number;

  /**
   * The unknown teamId from the request.
   */
  teamId: number;

  /**
   * The type of envelope to get.
   *
   * Set to null to bypass check.
   */
  type: EnvelopeType | null;
};

/**
 * Generate the Drizzle condition for a multiple envelope query.
 *
 * This will return a query that allows a user to get documents if they have valid access to them.
 *
 * NOTE: Be extremely careful when modifying this function. Needs at minimum two reviewers to approve any changes.
 */
export const getMultipleEnvelopeWhere = async ({ ids, userId, teamId, type }: GetMultipleEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!ids.ids || !userId || !teamId || type === undefined) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope IDs not found',
    });
  }

  // Validate that the user belongs to the team provided.
  const team = await getTeamById({ teamId, userId });

  const envelopeOrInput: Array<SQL | undefined> = [
    // Allow access if they own the document.
    eq(envelopes.userId, userId),
    // Or, if they belong to the team that the document is associated with.
    and(
      inArray(envelopes.visibility, TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole] as Array<DocumentVisibility>),
      eq(envelopes.teamId, team.id),
    ),
  ];

  // Allow access to documents sent from the team email.
  if (team.teamEmail) {
    envelopeOrInput.push(
      inArray(envelopes.userId, db.select({ id: users.id }).from(users).where(eq(users.email, team.teamEmail.email))),
    );
  }

  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
  // NOTE: DO NOT PUT ANY CODE AFTER THIS POINT.
  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `or` is given a non-empty list, so `and` always returns a condition.
  const envelopeWhere = and(unsafeBuildEnvelopeIdsCondition(ids, type), or(...envelopeOrInput)) as SQL;

  // Final backup validation incase something goes wrong.
  if (envelopeOrInput.length < 2 || !userId || !teamId || !team.id || teamId !== team.id) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Query not valid',
    });
  }

  // Do not modify this return directly, all adjustments need to be made prior to the above if statement.
  return {
    envelopeWhere,
    team,
  };
};
