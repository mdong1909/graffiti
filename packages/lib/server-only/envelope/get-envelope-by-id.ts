import { db } from '@graffiti/db';
import type { DocumentVisibility, EnvelopeType } from '@graffiti/db/enums';
import { envelopeItems, envelopes, recipients, users } from '@graffiti/db/schema';
import type { SQL } from 'drizzle-orm';
import { and, asc, eq, inArray, or } from 'drizzle-orm';

import { TEAM_DOCUMENT_VISIBILITY_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import type { EnvelopeIdOptions } from '../../utils/envelope';
import { unsafeBuildEnvelopeIdQuery } from '../../utils/envelope';
import { logger } from '../../utils/logger';
import { getTeamById } from '../team/get-team';

export type GetEnvelopeByIdOptions = {
  id: EnvelopeIdOptions;

  /**
   * The validated team ID.
   */
  userId: number;

  /**
   * The unvalidated team ID.
   */
  teamId: number;

  /**
   * The type of envelope to get.
   *
   * Set to null to bypass check.
   */
  type: EnvelopeType | null;
};

export const getEnvelopeById = async ({ id, userId, teamId, type }: GetEnvelopeByIdOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    teamId,
    type,
  });

  const envelope = await db.query.envelopes.findFirst({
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

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope could not be found',
    });
  }

  return {
    ...envelope,
    user: {
      id: envelope.user.id,
      name: envelope.user.name || '',
      email: envelope.user.email,
    },
  };
};

export type GetEnvelopeByIdResponse = Awaited<ReturnType<typeof getEnvelopeById>>;

export type GetEnvelopeWhereInputOptions = {
  id: EnvelopeIdOptions;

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
 * Build the Drizzle condition for an envelope ID reference, matching `unsafeBuildEnvelopeIdQuery`.
 *
 * This is UNSAFE because it does not validate access, it just builds the condition for ID and TYPE.
 */
export const unsafeBuildEnvelopeIdCondition = (id: EnvelopeIdOptions, type: EnvelopeType | null) => {
  const query: { id?: string; type?: EnvelopeType; secondaryId?: string } = unsafeBuildEnvelopeIdQuery(id, type);

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the id part is always set, so `and` returns a condition.
  return and(
    query.id !== undefined ? eq(envelopes.id, query.id) : undefined,
    query.type !== undefined ? eq(envelopes.type, query.type) : undefined,
    query.secondaryId !== undefined ? eq(envelopes.secondaryId, query.secondaryId) : undefined,
  ) as SQL;
};

/**
 * Generate the Drizzle condition for a given envelope query.
 *
 * This will return a condition that allows a user to get a document if they have valid access to it.
 * It only references columns of the `envelopes` table without correlated subqueries, so it can be used
 * in both `db.select()` and `db.query.envelopes` queries.
 *
 * NOTE: Be extremely careful when modifying this function. Needs at minimum two reviewers to approve any changes.
 */
export const getEnvelopeWhere = async ({ id, userId, teamId, type }: GetEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!id.id || !userId || !teamId || type === undefined) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope ID not found',
    });
  }

  // Validate that the user belongs to the team provided.
  const team = await getTeamById({ teamId, userId });

  const envelopeOrInput: Array<SQL | undefined> = [
    // Allow access if they own the document.
    eq(envelopes.userId, userId),
    // Or, if they belong to the team that the document is associated with.
    and(
      inArray(envelopes.visibility, TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole]),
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
  const envelopeWhere = and(unsafeBuildEnvelopeIdCondition(id, type), or(...envelopeOrInput)) as SQL;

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

/**
 * Prisma-shaped variant of `getEnvelopeWhere`, kept only for call sites outside the envelope area
 * which have not moved to Drizzle yet (recipient and field). Delete it once they have.
 */
export const getEnvelopeWhereInput = async ({ id, userId, teamId, type }: GetEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!id.id || !userId || !teamId || type === undefined) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Envelope ID not found',
    });
  }

  // Validate that the user belongs to the team provided.
  const team = await getTeamById({ teamId, userId });

  const envelopeOrInput: Array<{
    userId?: number;
    visibility?: { in: Array<DocumentVisibility> };
    teamId?: number;
    user?: { email: string };
  }> = [
    // Allow access if they own the document.
    {
      userId,
    },
    // Or, if they belong to the team that the document is associated with.
    {
      visibility: {
        in: TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole],
      },
      teamId: team.id,
    },
  ];

  // Allow access to documents sent from the team email.
  if (team.teamEmail) {
    envelopeOrInput.push({
      user: {
        email: team.teamEmail.email,
      },
    });
  }

  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
  // NOTE: DO NOT PUT ANY CODE AFTER THIS POINT.
  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@

  const envelopeWhereInput = {
    ...unsafeBuildEnvelopeIdQuery(id, type),
    OR: envelopeOrInput,
  };

  // Final backup validation incase something goes wrong.
  if (envelopeWhereInput.OR.length < 2 || !userId || !teamId || !team.id || teamId !== team.id) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'Query not valid',
    });
  }

  // Do not modify this return directly, all adjustments need to be made prior to the above if statement.
  return {
    envelopeWhereInput,
    team,
  };
};
