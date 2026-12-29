import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { projects } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { refuse } from "../vendors/change-vendor.server";
import { lockTeam } from "./insert-issue.server";
import { isVisibleProject } from "./visible-projects.server";

/** Holds a project the member may see, and its team, whose lock keeps a vendor's access from ending meanwhile. */
export const lockProject = async (tx: Tx, member: ActiveMembership, id: string) => {
  await lockTeam(tx, member.estateId);

  const [project] = await tx
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), isVisibleProject(member)))
    .for("no key update");

  if (!project) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Project not found",
    });
  }

  return project;
};

/** The same for putting an issue in it. */
export const lockOpenProject = async (tx: Tx, member: ActiveMembership, id: string) => {
  const project = await lockProject(tx, member, id);

  if (project.closedAt) {
    throw refuse(`${project.name} is closed. Reopen it first.`);
  }

  return project;
};
