import { TEAM_DOCUMENT_VISIBILITY_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { DocumentVisibility, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdsOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdsQuery } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import type { SQL } from "drizzle-orm";
import { and, eq, inArray, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, users } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";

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
  const query: { id: { in: Array<string> }; type?: EnvelopeType } = unsafeBuildEnvelopeIdsQuery(
    ids,
    type,
  );

  return and(
    inArray(envelopes.id, query.id.in),
    query.type ? eq(envelopes.type, query.type) : undefined,
  );
};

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
export const getMultipleEnvelopeWhere = async ({
  ids,
  userId,
  teamId,
  type,
}: GetMultipleEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!ids.ids || !userId || !teamId || type === undefined) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope IDs not found",
    });
  }

  // Validate that the user belongs to the team provided.
  const team = await getTeamById({ teamId, userId });

  const envelopeOrInput: Array<SQL | undefined> = [
    // Allow access if they own the document.
    eq(envelopes.userId, userId),
    // Or, if they belong to the team that the document is associated with.
    and(
      inArray(
        envelopes.visibility,
        TEAM_DOCUMENT_VISIBILITY_MAP[team.currentTeamRole] as Array<DocumentVisibility>,
      ),
      eq(envelopes.teamId, team.id),
    ),
  ];

  // Allow access to documents sent from the team email.
  if (team.teamEmail) {
    envelopeOrInput.push(
      inArray(
        envelopes.userId,
        db.select({ id: users.id }).from(users).where(eq(users.email, team.teamEmail.email)),
      ),
    );
  }

  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
  // NOTE: DO NOT PUT ANY CODE AFTER THIS POINT.
  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `or` is given a non-empty list, so `and` always returns a condition.
  const envelopeWhere = and(
    unsafeBuildEnvelopeIdsCondition(ids, type),
    or(...envelopeOrInput),
  ) as SQL;

  // Final backup validation incase something goes wrong.
  if (envelopeOrInput.length < 2 || !userId || !teamId || !team.id || teamId !== team.id) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Query not valid",
    });
  }

  // Do not modify this return directly, all adjustments need to be made prior to the above if statement.
  return {
    envelopeWhere,
    team,
  };
};
