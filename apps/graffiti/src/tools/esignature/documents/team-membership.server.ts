import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { estateMembers, estates } from "../../../../db/schema/index";
import { isActiveMember } from "../../../server/team/active-member";
import { memberHasPermission } from "../../../server/team/member-permission";

/**
 * Condition matching the teams the user may send documents for.
 *
 * Uncorrelated so it works in both `db.select()` and `db.query` where clauses.
 */
export const canSendInTeam = (userId: number) =>
  inArray(
    estates.id,
    db
      .select({ estateId: estateMembers.estateId })
      .from(estateMembers)
      .where(
        and(
          eq(estateMembers.userId, userId),
          isActiveMember(estateMembers),
          memberHasPermission(estateMembers, "esignature.send"),
        ),
      ),
  );
