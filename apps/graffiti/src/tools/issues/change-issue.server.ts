import {
  CHANGE_ISSUES,
  hasPermission,
  SEE_ISSUES,
} from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  issueCategories,
  issueFollowers,
  issueReads,
  issues,
  issueVendors,
  estateMembers,
  users,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { isActiveMember } from "../../server/team/active-member";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { findDefaultOwner } from "./default-owner.server";
import { getStatusKind } from "./events";
import { insertIssue, lockTeam, markRead } from "./insert-issue.server";
import { lockOpenProject } from "./lock-project.server";
import { saveReferences } from "./references.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type { CreateIssueInput, UpdateIssueInput } from "./schema";
import { tellOfInherited } from "./tell.server";
import { canSeeIssue, isVisibleIssue } from "./visible-issues.server";

/** Opens an issue, which goes to whoever gets new ones. Whoever opened it follows it. A contractor's is shared with their vendor. */
export const createIssue = async (
  userId: number,
  { title, description, projectId }: CreateIssueInput,
) => {
  const member = await requireIssuesMembership(userId, CHANGE_ISSUES);
  const { estateId, vendorId } = member;

  if (projectId !== undefined && !hasPermission(member, "issues.update")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  return await db.transaction(async (tx) => {
    if (projectId !== undefined) {
      await lockOpenProject(tx, estateId, projectId);
    }

    const id = await insertIssue(tx, {
      estateId,
      createdById: userId,
      title,
      description,
      projectId,
    });

    if (vendorId !== null) {
      const now = new Date();

      await tx.insert(issueVendors).values({
        issueId: id,
        vendorId,
        createdAt: now,
        sharedAt: now,
        sharedById: userId,
      });
    }

    await recordEvent(tx, {
      kind: "issues.opened",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title,
      },
    });

    return id;
  });
};

/** Changes what is given. Only a new status is an update: the rest says nothing about progress. */
export const updateIssue = async (
  userId: number,
  { id, title, description, status, ownerId, dueOn, categoryIds }: UpdateIssueInput,
) => {
  const member = await requireIssuesMembership(userId, CHANGE_ISSUES);
  const { estateId } = member;
  const isOnlyStatus = [title, description, ownerId, dueOn, categoryIds].every(
    (value) => value === undefined,
  );

  if (!isOnlyStatus && !hasPermission(member, "issues.update")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Not authorized to perform this action.",
    });
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, member, id);
    const isStatusNew = status !== undefined && status !== issue.status;

    await tx
      .update(issues)
      .set({
        // Drizzle leaves a column alone when its value is undefined.
        title,
        description,
        dueOn,
        ...(isStatusNew && {
          status,
          lastUpdateAt: now,
          closedAt: status === IssueStatus.DONE ? now : null,
          closedById: status === IssueStatus.DONE ? userId : null,
        }),
        id,
      })
      .where(eq(issues.id, id));

    if (description !== undefined) {
      await saveReferences(tx, { estateId, issueId: id, commentId: null, text: description });
    }

    const about = {
      estateId,
      actor: {
        userId,
      },
      thingId: id,
    };
    const data = {
      title: title ?? issue.title,
    };

    if (isStatusNew) {
      await markRead(tx, userId, [id], now);
      await recordEvent(tx, {
        ...about,
        kind: getStatusKind(issue.status, status),
        data,
      });
    }

    if (ownerId !== undefined && ownerId !== issue.ownerId) {
      await changeOwner(tx, { estateId, userId, issueId: id, ownerId, title: data.title });
    } else if (isStatusNew && issue.status === IssueStatus.DONE) {
      await replaceOwnerWhoLeft(tx, estateId, issue);
    }

    if (categoryIds) {
      await setCategories(tx, { estateId, issueId: id, categoryIds });
    }
  });

  return id;
};

/** Only for oneself. The owner hears about their issue anyway. */
export const followIssue = async (
  userId: number,
  { id, isFollowing }: { id: string; isFollowing: boolean },
) => {
  const member = await requireIssuesMembership(userId, SEE_ISSUES);

  await db.transaction(async (tx) => {
    await lockIssue(tx, member, id);

    if (isFollowing) {
      await tx
        .insert(issueFollowers)
        .values({
          issueId: id,
          userId,
        })
        .onConflictDoNothing();
    } else {
      await tx
        .delete(issueFollowers)
        .where(and(eq(issueFollowers.issueId, id), eq(issueFollowers.userId, userId)));
    }
  });

  return id;
};

/** Marks the issues the person may see as read by them: the ones in `ids`, or all of them. */
export const readIssues = async (userId: number, ids?: ReadonlyArray<string>) => {
  const member = await requireIssuesMembership(userId, SEE_ISSUES);

  await db.transaction(async (tx) => {
    const own = await tx
      .select({
        id: issues.id,
      })
      .from(issues)
      .where(and(isVisibleIssue(member), ids && inArray(issues.id, [...ids])));

    await markRead(
      tx,
      userId,
      own.map(({ id }) => id),
      new Date(),
    );
  });
};

/** Holds an issue and its team. Refuses one the member may not see as if it didn't exist. */
export const lockIssue = async (tx: Tx, member: ActiveMembership, id: string) => {
  await lockTeam(tx, member.estateId);

  const [issue] = await tx
    .select()
    .from(issues)
    .where(and(eq(issues.id, id), isVisibleIssue(member)))
    .for("no key update");

  if (!issue) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Issue not found",
    });
  }

  return issue;
};

type ChangeOwnerOptions = {
  estateId: number;
  /** Who does it. */
  userId: number;
  issueId: string;
  ownerId: number;
  title: string;
};

/** Gives an issue to someone, and says so. */
const changeOwner = async (
  tx: Tx,
  { estateId, userId, issueId, ownerId, title }: ChangeOwnerOptions,
) => {
  const owner = await giveIssue(tx, { estateId, issueId, ownerId });
  const about = {
    estateId,
    actor: {
      userId,
    },
    thingId: issueId,
  };

  if (ownerId === userId) {
    await recordEvent(tx, {
      ...about,
      kind: "issues.taken",
      data: {
        title,
      },
    });

    return;
  }

  // News to them, however often they have opened it.
  await tx
    .insert(issueReads)
    .values({
      issueId,
      userId: ownerId,
      readAt: NEVER,
    })
    .onConflictDoUpdate({
      target: [issueReads.issueId, issueReads.userId],
      set: {
        readAt: NEVER,
      },
    });
  await recordEvent(tx, {
    ...about,
    kind: "issues.assigned",
    data: {
      title,
      owner,
    },
  });
};

type GiveIssueOptions = {
  estateId: number;
  issueId: string;
  ownerId: number;
};

/** Gives an issue to a member, who then has no need to follow it. Answers with their name. */
const giveIssue = async (tx: Tx, { estateId, issueId, ownerId }: GiveIssueOptions) => {
  const [member] = await tx
    .select({
      name: users.name,
      email: users.email,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.userId, ownerId),
        isActiveMember(estateMembers),
        canSeeIssue(sql`${issueId}`),
      ),
    );

  if (!member) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "An issue's owner has to be a member of its estate who can see it",
    });
  }

  await tx
    .update(issues)
    .set({
      ownerId,
    })
    .where(eq(issues.id, issueId));
  await tx
    .delete(issueFollowers)
    .where(and(eq(issueFollowers.issueId, issueId), eq(issueFollowers.userId, ownerId)));

  return member.name || member.email;
};

/** A finished issue keeps an owner who left, but an open one needs somebody. */
const replaceOwnerWhoLeft = async (
  tx: Tx,
  estateId: number,
  { id, ownerId }: { id: string; ownerId: number },
) => {
  const [member] = await tx
    .select({
      id: estateMembers.id,
    })
    .from(estateMembers)
    .where(
      and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.userId, ownerId),
        isActiveMember(estateMembers),
      ),
    );

  if (!member) {
    const given = await tx
      .update(issues)
      .set({
        ownerId: await findDefaultOwner(tx, estateId),
      })
      .where(eq(issues.id, id))
      .returning();

    await tellOfInherited(tx, given);
  }
};

type SetCategoriesOptions = {
  estateId: number;
  issueId: string;
  categoryIds: ReadonlyArray<string>;
};

const setCategories = async (tx: Tx, { estateId, issueId, categoryIds }: SetCategoriesOptions) => {
  const found = await tx
    .select({
      id: categories.id,
    })
    .from(categories)
    .where(and(eq(categories.estateId, estateId), inArray(categories.id, [...categoryIds])));

  if (found.length !== new Set(categoryIds).size) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Category not found",
    });
  }

  await tx.delete(issueCategories).where(eq(issueCategories.issueId, issueId));

  if (found.length > 0) {
    await tx.insert(issueCategories).values(
      found.map(({ id }) => ({
        issueId,
        categoryId: id,
      })),
    );
  }
};

/** When someone last read what is news to them, whatever they had read. */
export const NEVER = new Date(0);
