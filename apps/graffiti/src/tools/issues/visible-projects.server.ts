import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, eq, exists, isNull, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { db } from "../../../db/client";
import { projects, projectVendors } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";

/** Matches the projects a member may see: all of the estate's, or for a contractor the ones their vendor is on now. */
export const isVisibleProject = (member: ActiveMembership): SQL | undefined => {
  const isOwn = eq(projects.estateId, member.estateId);

  if (hasPermission(member, "issues.view")) {
    return isOwn;
  }

  if (!hasPermission(member, "issues.viewShared") || member.vendorId === null) {
    return sql`false`;
  }

  return and(
    isOwn,
    exists(
      db
        .select({
          id: projectVendors.projectId,
        })
        .from(projectVendors)
        .where(
          and(
            eq(projectVendors.projectId, projects.id),
            eq(projectVendors.vendorId, member.vendorId),
            isNull(projectVendors.endedAt),
          ),
        ),
    ),
  );
};
