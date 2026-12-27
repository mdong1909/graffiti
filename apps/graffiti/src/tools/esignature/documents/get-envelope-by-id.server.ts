import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Permission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeIdOptions } from "@graffiti/shared/utils/envelope.ts";
import { unsafeBuildEnvelopeIdQuery } from "@graffiti/shared/utils/envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { asc, eq, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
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
  estateId: number;

  /**
   * What the caller is about to do with it.
   */
  permission: EnvelopePermission;
};

export const getEnvelopeById = async ({
  id,
  userId,
  estateId,
  permission,
}: GetEnvelopeByIdOptions) => {
  const { envelopeWhere } = await getEnvelopeWhere({
    id,
    userId,
    estateId,
    permission,
  });

  const envelope = await db.query.envelopes.findFirst({
    where: envelopeWhere,
    with: {
      envelopeItems: {
        with: {
          documentData: true,
        },
      },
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
   * The unknown estateId from the request.
   */
  estateId: number;

  /**
   * What the caller is about to do with it.
   */
  permission: EnvelopePermission;
};

/**
 * Build the Drizzle condition for an envelope ID reference, matching `unsafeBuildEnvelopeIdQuery`.
 *
 * This is UNSAFE because it does not validate access, it just builds the condition for the ID.
 */
export const unsafeBuildEnvelopeIdCondition = (options: EnvelopeIdOptions) => {
  const { id } = unsafeBuildEnvelopeIdQuery(options);

  return eq(envelopes.id, id);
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
  estateId,
  permission,
}: GetEnvelopeWhereInputOptions) => {
  // Backup validation incase something goes wrong.
  if (!id.id || !userId || !estateId) {
    logger.error(`[CRTICAL ERROR]: MUST NEVER HAPPEN`);

    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope ID not found",
    });
  }

  // Validate that the user belongs to the team provided.
  const team = await getTeamById({ estateId, userId });

  if (!hasPermission(team.access, permission)) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@
  // NOTE: DO NOT PUT ANY CODE AFTER THIS POINT.
  // @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@

  const envelopeWhere = sql`(${unsafeBuildEnvelopeIdCondition(id)} and ${eq(envelopes.estateId, team.id)})`;

  // Final backup validation incase something goes wrong.
  if (!userId || !estateId || !team.id || estateId !== team.id) {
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
