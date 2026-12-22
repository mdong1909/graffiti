import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import type { SQL } from "drizzle-orm";
import { and, asc, eq, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopeItems, envelopes, recipients } from "../../../../db/schema/index";
import { getTeamById } from "../../../server/team/get-team";

export type EnvelopePermission = Extract<Permission, `esignature.${string}`>;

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

  /**
   * What the caller is about to do with it.
   */
  permission: EnvelopePermission;
};

export const getEnvelopeById = async ({
  id,
  userId,
  teamId,
  type,
  permission,
}: GetEnvelopeByIdOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    teamId,
    type,
    permission,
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
      message: "Envelope could not be found",
    });
  }

  return {
    ...envelope,
    user: {
      id: envelope.user.id,
      name: envelope.user.name || "",
      email: envelope.user.email,
    },
  };
};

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

  /**
   * What the caller is about to do with it.
   */
  permission: EnvelopePermission;
};

/**
 * Build the Drizzle condition for an envelope ID reference, matching `unsafeBuildEnvelopeIdQuery`.
 *
 * This is UNSAFE because it does not validate access, it just builds the condition for ID and TYPE.
 */
export const unsafeBuildEnvelopeIdCondition = (
  id: EnvelopeIdOptions,
  type: EnvelopeType | null,
) => {
  const query: { id: string; type?: EnvelopeType } = unsafeBuildEnvelopeIdQuery(id, type);

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the id part is always set, so `and` returns a condition.
  return and(
    eq(envelopes.id, query.id),
    query.type !== undefined ? eq(envelopes.type, query.type) : undefined,
  ) as SQL;
};

/**
 * Generate the Drizzle condition for a given envelope query.
 *
 * This will return a condition that allows a user to reach a document in a team they belong to, where their role
 * holds `permission`. Everyone who may see one document of the team may see them all.
 * It only references columns of the `envelopes` table without correlated subqueries, so it can be used
 * in both `db.select()` and `db.query.envelopes` queries.
 *
 * NOTE: Be extremely careful when modifying this function. Needs at minimum two reviewers to approve any changes.
 */
export const getEnvelopeWhere = async ({
  id,
  userId,
  teamId,
  type,
  permission,
}: GetEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!id.id || !userId || !teamId || type === undefined) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope ID not found",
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

  const envelopeWhere = sql`(${unsafeBuildEnvelopeIdCondition(id, type)} and ${eq(envelopes.teamId, team.id)})`;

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
