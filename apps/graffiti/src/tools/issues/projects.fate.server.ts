import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { findProjects } from "./find-projects.server";
import type { ProjectDetails } from "./find-projects.server";

export const projectDataView = dataView<ProjectDetails>("Project")({
  id: true,
  name: true,
  isClosed: true,
  vendors: true,
});

export type Project = Entity<typeof projectDataView, "Project">;

export const findProjectRecords = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return membership && hasPermission(membership, "issues.view")
    ? await findProjects(membership.estateId, ids)
    : [];
};

const projectType = fateType<ProjectDetails>({
  view: projectDataView,
  byIds: async ({ ctx, ids }) => await findProjectRecords(ctx, ids),
});

export default [projectType];
