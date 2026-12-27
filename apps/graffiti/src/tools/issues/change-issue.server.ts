import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  categories,
  issueCategories,
  issueFollowers,
  issueReads,
  issues,
  estateMembers,
  users,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { isActiveMember } from "../../server/team/active-member";
import { findDefaultOwner } from "./default-owner.server";
import { getStatusKind } from "./events";
import { insertIssue, lockTeam, markRead } from "./insert-issue.server";
import { requireIssuesTeam } from "./require-issues-team.server";
import type { CreateIssueInput, UpdateIssueInput } from "./schema";
import { tellOfInherited } from "./tell.server";

/** Opens an issue, which goes to whoever gets new ones. Whoever opened it follows it. */
export const createIssue = async (userId: number, { title, description }: CreateIssueInput) => {
  const estateId = await requireIssuesTeam(userId, "issues.update");

  return await db.transaction(async (tx) => {
    const id = await insertIssue(tx, {
      estateId,
      createdById: userId,
      title,
      description,
    });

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
  const estateId = await requireIssuesTeam(userId, "issues.update");
  const now = new Date();

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, estateId, id);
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
      const owner = await giveIssue(tx, { estateId, issueId: id, ownerId });

      if (ownerId === userId) {
        await recordEvent(tx, {
          ...about,
          kind: "issues.taken",
          data,
        });
      } else {
        // News to them, however often they have opened it.
        await tx
          .insert(issueReads)
          .values({
            issueId: id,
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
            ...data,
            owner,
          },
        });
      }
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
  const estateId = await requireIssuesTeam(userId, "issues.view");

  await db.transaction(async (tx) => {
    await lockIssue(tx, estateId, id);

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

/** Marks the estate's issues as read by the person: the ones in `ids`, or all of them. */
export const readIssues = async (userId: number, ids?: ReadonlyArray<string>) => {
  const estateId = await requireIssuesTeam(userId, "issues.view");

  await db.transaction(async (tx) => {
    const own = await tx
      .select({
        id: issues.id,
      })
      .from(issues)
      .where(and(eq(issues.estateId, estateId), ids && inArray(issues.id, [...ids])));

    await markRead(
      tx,
      userId,
      own.map(({ id }) => id),
      new Date(),
    );
  });
};

/** Holds an issue and its team. Refuses one of another estate as if it didn't exist. */
export const lockIssue = async (tx: Tx, estateId: number, id: string) => {
  await lockTeam(tx, estateId);

  const [issue] = await tx
    .select()
    .from(issues)
    .where(and(eq(issues.id, id), eq(issues.estateId, estateId)))
    .for("no key update");

  if (!issue) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Issue not found",
    });
  }

  return issue;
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
      ),
    );

  if (!member) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "An issue's owner has to be a member of its estate",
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

const NEVER = new Date(0);
