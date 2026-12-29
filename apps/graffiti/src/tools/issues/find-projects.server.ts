import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { groupBy } from "remeda";

import { db } from "../../../db/client";
import { projects, projectVendors, vendors } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { isVisibleProject } from "./visible-projects.server";

/** The projects a member may see, the newest first, with the vendors on each now. */
export const findProjects = async (member: ActiveMembership, ids?: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      closedAt: projects.closedAt,
    })
    .from(projects)
    .where(and(isVisibleProject(member), ids && inArray(projects.id, [...ids])))
    .orderBy(desc(projects.createdAt), desc(projects.id));
  const on = await db
    .select({
      projectId: projectVendors.projectId,
      id: vendors.id,
      name: vendors.name,
    })
    .from(projectVendors)
    .innerJoin(vendors, eq(vendors.id, projectVendors.vendorId))
    .where(
      and(
        inArray(
          projectVendors.projectId,
          rows.map(({ id }) => id),
        ),
        isNull(projectVendors.endedAt),
      ),
    )
    .orderBy(asc(vendors.name));
  const vendorsOf = groupBy(on, ({ projectId }) => projectId);

  return rows.map(({ id, name, closedAt }) => ({
    id,
    name,
    isClosed: closedAt !== null,
    /** The ones whose people see every issue in it. */
    vendors: (vendorsOf[id] ?? []).map((vendor) => ({ id: vendor.id, name: vendor.name })),
  }));
};

export type ProjectDetails = Awaited<ReturnType<typeof findProjects>>[number];
