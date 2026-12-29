import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { projects } from "../../../db/schema/index";
import { refuse } from "../vendors/change-vendor.server";
import { lockTeam } from "./insert-issue.server";

/** Holds a project and its team, whose lock keeps a vendor's access from ending meanwhile. */
export const lockProject = async (tx: Tx, estateId: number, id: string) => {
  await lockTeam(tx, estateId);

  const [project] = await tx
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.estateId, estateId)))
    .for("no key update");

  if (!project) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Project not found",
    });
  }

  return project;
};

/** The same for putting an issue in it. */
export const lockOpenProject = async (tx: Tx, estateId: number, id: string) => {
  const project = await lockProject(tx, estateId, id);

  if (project.closedAt) {
    throw refuse(`${project.name} is closed. Reopen it first.`);
  }

  return project;
};
