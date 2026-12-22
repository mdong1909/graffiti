import { getRolesWithPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { teamMembers, teams } from "../../../../db/schema/index";
import { isActiveMember } from "../../../server/team/active-member";

/**
 * Condition matching the teams the user may send documents for.
 *
 * Uncorrelated so it works in both `db.select()` and `db.query` where clauses.
 */
export const canSendInTeam = (userId: number) =>
  inArray(
    teams.id,
    db
      .select({ teamId: teamMembers.teamId })
      .from(teamMembers)
      .where(
        and(
          eq(teamMembers.userId, userId),
          isActiveMember(teamMembers),
          inArray(teamMembers.role, getRolesWithPermission("esignature.send")),
        ),
      ),
  );
