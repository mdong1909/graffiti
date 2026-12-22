import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdsOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdsQuery } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import { envelopes } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";
import type { EnvelopePermission } from "./get-envelope-by-id.server";

/**
 * Fetches multiple envelopes by their IDs with proper access control.
 *
 * Only returns envelopes of a team the user belongs to, where their role holds `permission`.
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

  /**
   * What the caller is about to do with it.
   */
  permission: EnvelopePermission;
};

/**
 * Generate the Drizzle condition for a multiple envelope query.
 *
 * This will return a query that allows a user to reach documents in a team they belong to, where their role
 * holds `permission`.
 *
 * NOTE: Be extremely careful when modifying this function. Needs at minimum two reviewers to approve any changes.
 */
export const getMultipleEnvelopeWhere = async ({
  ids,
  userId,
  teamId,
  type,
  permission,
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

  if (!hasPermission(team.currentTeamRole, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
  // NOTE: DO NOT PUT ANY CODE AFTER THIS POINT.
  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@

  const envelopeWhere = sql`(${unsafeBuildEnvelopeIdsCondition(ids, type)} and ${eq(envelopes.teamId, team.id)})`;

  // Final backup validation incase something goes wrong.
  if (!userId || !teamId || !team.id || teamId !== team.id) {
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
