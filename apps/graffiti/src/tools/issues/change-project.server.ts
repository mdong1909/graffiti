import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { issues, projects, projectVendors } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { refuse } from "../vendors/change-vendor.server";
import { findContractorVendors } from "../vendors/contractor-vendors.server";
import { lockIssue } from "./change-issue.server";
import { dropWhoCantSee } from "./drop-who-cant-see.server";
import { lockTeam } from "./insert-issue.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type {
  CreateProjectInput,
  ProjectVendorInput,
  SetIssueProjectInput,
  UpdateProjectInput,
} from "./schema";

/** Starts a project with the vendors on it, whose people will see every issue put in it. */
export const createProject = async (userId: number, { name, vendorIds }: CreateProjectInput) => {
  const { estateId } = await requireIssuesMembership(userId, "issues.update");

  return await db.transaction(async (tx) => {
    await lockTeam(tx, estateId);

    const now = new Date();
    const [{ id }] = await tx
      .insert(projects)
      .values({
        estateId,
        name,
        createdById: userId,
        createdAt: now,
      })
      .returning({
        id: projects.id,
      });

    for (const vendorId of new Set(vendorIds)) {
      await putVendorOn(tx, { estateId, userId, id, vendorId });
    }

    return id;
  });
};

/** Renames it, or closes and reopens it, which changes nothing about who sees it. */
export const updateProject = async (userId: number, { id, name, isClosed }: UpdateProjectInput) => {
  const { estateId } = await requireIssuesMembership(userId, "issues.update");

  await db.transaction(async (tx) => {
    const project = await lockProject(tx, estateId, id);

    await tx
      .update(projects)
      .set({
        id,
        // Drizzle leaves a column alone when its value is undefined.
        name,
        ...(isClosed !== undefined && {
          closedAt: isClosed ? (project.closedAt ?? new Date()) : null,
        }),
      })
      .where(eq(projects.id, id));
  });

  return id;
};

/** Lets a vendor's people see every issue in the project, from before now too. */
export const addProjectVendor = async (userId: number, { id, vendorId }: ProjectVendorInput) => {
  const { estateId } = await requireIssuesMembership(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockProject(tx, estateId, id);
    await putVendorOn(tx, { estateId, userId, id, vendorId });
  });

  return id;
};

/** Hides the project's issues from a vendor's people, but for the ones shared with them or that they opened. */
export const removeProjectVendor = async (userId: number, { id, vendorId }: ProjectVendorInput) => {
  const { estateId } = await requireIssuesMembership(userId, "issues.update");

  await db.transaction(async (tx) => {
    await lockProject(tx, estateId, id);
    await tx
      .update(projectVendors)
      .set({
        endedAt: new Date(),
      })
      .where(
        and(
          eq(projectVendors.projectId, id),
          eq(projectVendors.vendorId, vendorId),
          isNull(projectVendors.endedAt),
        ),
      );
    await dropWhoCantSee(tx, { estateId, issueIds: await findIssueIds(tx, [id]) });
  });

  return id;
};

/** Takes a vendor off every project, as its access ends. Whoever is hired later is on none. */
export const leaveProjects = async (
  tx: Tx,
  { estateId, vendorId }: { estateId: number; vendorId: string },
) => {
  const left = await tx
    .update(projectVendors)
    .set({
      endedAt: new Date(),
    })
    .where(and(eq(projectVendors.vendorId, vendorId), isNull(projectVendors.endedAt)))
    .returning({
      projectId: projectVendors.projectId,
    });

  await dropWhoCantSee(tx, {
    estateId,
    issueIds: await findIssueIds(
      tx,
      left.map(({ projectId }) => projectId),
    ),
  });
};

/** Puts an issue in a project, whose vendors then see all of it, or takes it out of the one it's in. */
export const setIssueProject = async (userId: number, { id, projectId }: SetIssueProjectInput) => {
  const member = await requireIssuesMembership(userId, "issues.update");
  const { estateId } = member;

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, member, id);

    if (issue.projectId === projectId) {
      return;
    }

    const project = projectId === null ? null : await lockProject(tx, estateId, projectId);

    if (project?.closedAt) {
      throw refuse(`${project.name} is closed. Reopen it first.`);
    }

    await tx
      .update(issues)
      .set({
        projectId,
      })
      .where(eq(issues.id, id));
    await dropWhoCantSee(tx, { estateId, issueIds: [id] });
    await recordEvent(tx, {
      kind: "issues.projectChanged",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: issue.title,
        project: project?.name ?? null,
      },
    });
  });

  return id;
};

type PutVendorOnOptions = ProjectVendorInput & {
  estateId: number;
  userId: number;
};

const putVendorOn = async (tx: Tx, { estateId, userId, id, vendorId }: PutVendorOnOptions) => {
  const vendors = await findContractorVendors(tx, estateId);

  if (!vendors.some((vendor) => vendor.id === vendorId)) {
    throw refuse("Nobody from that vendor has access to Graffiti.");
  }

  const added = {
    addedAt: new Date(),
    addedById: userId,
    endedAt: null,
  };

  await tx
    .insert(projectVendors)
    .values({
      projectId: id,
      vendorId,
      ...added,
    })
    .onConflictDoUpdate({
      target: [projectVendors.projectId, projectVendors.vendorId],
      set: added,
    });
};

/** Holds a project and its team, whose lock keeps a vendor's access from ending meanwhile. */
const lockProject = async (tx: Tx, estateId: number, id: string) => {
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

const findIssueIds = async (tx: Tx, projectIds: ReadonlyArray<string>) => {
  const rows = await tx
    .select({
      id: issues.id,
    })
    .from(issues)
    .where(inArray(issues.projectId, [...projectIds]));

  return rows.map(({ id }) => id);
};
