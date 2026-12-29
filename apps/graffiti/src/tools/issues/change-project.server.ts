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
import { lockOpenProject, lockProject } from "./lock-project.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type { CreateProjectInput, SetIssueProjectInput, UpdateProjectInput } from "./schema";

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

/**
 * Changes what is given. `vendorIds` is everyone who is on it from now: someone added sees every issue in it, from before
 * now too, and someone left out only the ones shared with them or that they opened. Closing it changes nothing about
 * who sees it.
 */
export const updateProject = async (
  userId: number,
  { id, name, isClosed, vendorIds }: UpdateProjectInput,
) => {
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

    if (vendorIds) {
      await setVendors(tx, { estateId, userId, id, vendorIds });
    }
  });

  return id;
};

type SetVendorsOptions = {
  estateId: number;
  userId: number;
  id: string;
  vendorIds: ReadonlyArray<string>;
};

const setVendors = async (tx: Tx, { estateId, userId, id, vendorIds }: SetVendorsOptions) => {
  const rows = await tx
    .select({
      vendorId: projectVendors.vendorId,
    })
    .from(projectVendors)
    .where(and(eq(projectVendors.projectId, id), isNull(projectVendors.endedAt)));
  const current = rows.map(({ vendorId }) => vendorId);
  const removed = current.filter((vendorId) => !vendorIds.includes(vendorId));

  for (const vendorId of new Set(vendorIds)) {
    if (!current.includes(vendorId)) {
      await putVendorOn(tx, { estateId, userId, id, vendorId });
    }
  }

  await tx
    .update(projectVendors)
    .set({
      endedAt: new Date(),
    })
    .where(and(eq(projectVendors.projectId, id), inArray(projectVendors.vendorId, removed)));

  if (removed.length > 0) {
    await dropWhoCantSee(tx, { estateId, issueIds: await findIssueIds(tx, [id]) });
  }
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

    const project = projectId === null ? null : await lockOpenProject(tx, estateId, projectId);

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

type PutVendorOnOptions = {
  estateId: number;
  userId: number;
  id: string;
  vendorId: string;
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

const findIssueIds = async (tx: Tx, projectIds: ReadonlyArray<string>) => {
  const rows = await tx
    .select({
      id: issues.id,
    })
    .from(issues)
    .where(inArray(issues.projectId, [...projectIds]));

  return rows.map(({ id }) => id);
};
