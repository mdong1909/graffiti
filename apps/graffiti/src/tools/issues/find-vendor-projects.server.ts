import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { projects, projectVendors } from "../../../db/schema/index";

/** Each vendor on each of the estate's projects, also once it was taken off. */
export const findVendorProjects = async (estateId: number) =>
  await db
    .select({
      vendorId: projectVendors.vendorId,
      id: projects.id,
      name: projects.name,
      addedAt: projectVendors.addedAt,
      endedAt: projectVendors.endedAt,
      closedAt: projects.closedAt,
    })
    .from(projectVendors)
    .innerJoin(projects, eq(projects.id, projectVendors.projectId))
    .where(eq(projects.estateId, estateId));
